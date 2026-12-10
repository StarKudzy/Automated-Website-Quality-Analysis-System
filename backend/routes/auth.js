"use strict";

// Import required packages
const express = require("express");
const bcrypt = require("bcrypt");
const crypto = require("node:crypto");
const { rateLimit } = require("express-rate-limit");

// Import User model
const User = require("../models/User");

// Import email service
const {
    sendVerificationEmail
} = require("../services/emailService");

// Create Express router
const router = express.Router();

// Verification token expires after 30 minutes
const VERIFICATION_TOKEN_TTL = 30 * 60 * 1000;

// =====================================
// RATE LIMITERS
// =====================================

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many attempts. Please try again later."
    }
});

const verificationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many verification requests. Please try again later."
    }
});

// =====================================
// VERIFICATION TOKEN HELPERS
// =====================================

// Generate a secure random token
const generateVerificationToken = () => {
    return crypto.randomBytes(32).toString("hex");
};

// Hash token before storing it in MongoDB
const hashVerificationToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
};

// Generate and save a new verification token
const createVerificationToken = async (user) => {
    const token = generateVerificationToken();

    user.emailVerificationTokenHash =
        hashVerificationToken(token);

    user.emailVerificationExpires = new Date(
        Date.now() + VERIFICATION_TOKEN_TTL
    );

    await user.save();

    return token;
};

// =====================================
// SESSION HELPER
// =====================================

const createUserSession = async (req, userId) => {

    await new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
            if (error) reject(error);
            else resolve();
        });
    });

    req.session.userId = userId.toString();

    await new Promise((resolve, reject) => {
        req.session.save((error) => {
            if (error) reject(error);
            else resolve();
        });
    });
};

// =====================================
// REGISTER
// POST /api/auth/register
// =====================================

router.post("/register", authLimiter, async (req, res) => {

    try {

        const { fullName, email, password } = req.body || {};

        // Validate input types
        if (
            typeof fullName !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Please provide your name, email and password."
            });
        }

        // Clean and normalize input
        const cleanName = fullName.trim();
        const cleanEmail = email.trim().toLowerCase();

        // Validate name
        if (cleanName.length < 2 || cleanName.length > 80) {
            return res.status(400).json({
                message: "Name must be between 2 and 80 characters."
            });
        }

        // Validate email format
        const emailPattern = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

        if (!emailPattern.test(cleanEmail)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        // Validate password
        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters and no more than 72 bytes."
            });
        }

        // Check for existing account
        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Generate verification token
        const verificationToken = generateVerificationToken();

        // Create unverified account
        const user = await User.create({

            fullName: cleanName,
            email: cleanEmail,
            passwordHash,

            emailVerified: false,

            emailVerificationTokenHash:
                hashVerificationToken(verificationToken),

            emailVerificationExpires: new Date(
                Date.now() + VERIFICATION_TOKEN_TTL
            )

        });

        // Send verification email
        try {

            await sendVerificationEmail({
                to: user.email,
                fullName: user.fullName,
                token: verificationToken
            });

        } catch (emailError) {

            console.error(
                "Verification email delivery failed:",
                emailError.message
            );

            return res.status(503).json({
                message: "Your account was created, but the verification email could not be sent. Please request another verification email."
            });

        }

        return res.status(201).json({
            message: "Account created. Please check your email to verify your account."
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        console.error("Registration error:", error.message);

        return res.status(500).json({
            message: "Unable to create your account. Please try again."
        });
    }
});

// =====================================
// VERIFY EMAIL
// GET /api/auth/verify-email
// =====================================

router.get("/verify-email", verificationLimiter, async (req, res) => {

    try {

        const { token } = req.query;

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/i.test(token)
        ) {
            return res.redirect("/register.html?verification=invalid");
        }

        const tokenHash = hashVerificationToken(token);

        // Find account with matching, unexpired token
        const user = await User.findOne({

            emailVerificationTokenHash: tokenHash,

            emailVerificationExpires: {
                $gt: new Date()
            }

        }).select(
            "+emailVerificationTokenHash +emailVerificationExpires"
        );

        if (!user) {
            return res.redirect("/register.html?verification=invalid");
        }

        // Activate account
        user.emailVerified = true;

        // Remove used verification token
        user.emailVerificationTokenHash = undefined;
        user.emailVerificationExpires = undefined;

        await user.save();

        // Redirect user to login
        return res.redirect("/login.html?verified=1");

    } catch (error) {

        console.error("Email verification error:", error.message);

        return res.redirect("/register.html?verification=error");
    }
});

// =====================================
// RESEND VERIFICATION EMAIL
// POST /api/auth/resend-verification
// =====================================

router.post(
    "/resend-verification",
    verificationLimiter,
    async (req, res) => {

        try {

            const { email } = req.body || {};

            if (typeof email !== "string") {
                return res.status(400).json({
                    message: "Please provide a valid email address."
                });
            }

            const cleanEmail = email.trim().toLowerCase();

            const user = await User.findOne({
                email: cleanEmail
            });

            // Return the same response for existing and
            // non-existing accounts to limit email enumeration.
            const genericMessage =
                "If your account requires verification, a verification email will be sent.";

            if (!user || user.emailVerified) {
                return res.status(200).json({
                    message: genericMessage
                });
            }

            // Generate a fresh token
            const token = await createVerificationToken(user);

            try {

                await sendVerificationEmail({
                    to: user.email,
                    fullName: user.fullName,
                    token
                });

            } catch (emailError) {

                console.error(
                    "Resend verification error:",
                    emailError.message
                );
            }

            return res.status(200).json({
                message: genericMessage
            });

        } catch (error) {

            console.error(
                "Resend verification error:",
                error.message
            );

            return res.status(500).json({
                message: "Unable to process your request."
            });
        }
    }
);

// =====================================
// LOGIN
// POST /api/auth/login
// =====================================

router.post("/login", authLimiter, async (req, res) => {

    try {

        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Please provide your email and password."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        if (
            !cleanEmail ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Invalid email or password."
            });
        }

        // Retrieve password hash
        const user = await User.findOne({
            email: cleanEmail
        }).select("+passwordHash");

        // Verify credentials
        if (
            !user ||
            !(await bcrypt.compare(password, user.passwordHash))
        ) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // Prevent unverified users from logging in
        if (!user.emailVerified) {
            return res.status(403).json({
                message: "Please verify your email address before logging in."
            });
        }

        // Create authenticated session
        await createUserSession(req, user._id);

        return res.status(200).json({
            message: "Login successful.",
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email
            }
        });

    } catch (error) {

        console.error("Login error:", error.message);

        return res.status(500).json({
            message: "Unable to log in. Please try again."
        });
    }
});

// =====================================
// CHECK AUTHENTICATION
// GET /api/auth/me
// =====================================

router.get("/me", async (req, res) => {

    try {

        if (!req.session.userId) {
            return res.status(200).json({
                authenticated: false
            });
        }

        const user = await User.findById(req.session.userId)
            .select("fullName email createdAt emailVerified");

        if (!user || !user.emailVerified) {

            req.session.destroy(() => {});

            return res.status(200).json({
                authenticated: false
            });
        }

        return res.status(200).json({
            authenticated: true,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email
            }
        });

    } catch (error) {

        console.error(
            "Authentication check error:",
            error.message
        );

        return res.status(500).json({
            message: "Unable to verify authentication."
        });
    }
});

// =====================================
// LOGOUT
// POST /api/auth/logout
// =====================================

router.post("/logout", (req, res) => {

    req.session.destroy((error) => {

        if (error) {
            return res.status(500).json({
                message: "Unable to log out."
            });
        }

        res.clearCookie("launchready.sid", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        });

        return res.status(200).json({
            message: "Logged out successfully."
        });
    });
});

// Export router
module.exports = router;