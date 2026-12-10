// Import required packages
const express = require("express");
const bcrypt = require("bcrypt");
const { rateLimit } = require("express-rate-limit");

// Import User model
const User = require("../models/User");

// Create Express router
const router = express.Router();

// Limit repeated authentication attempts
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many attempts. Please try again later."
    }
});

// Helper function to create a user session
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

// ================================
// REGISTER
// POST /api/auth/register
// ================================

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

        // Validate email
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

        // Check whether email already exists
        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        // Hash password before storing it
        const passwordHash = await bcrypt.hash(password, 12);

        // Create user in MongoDB
        const user = await User.create({
            fullName: cleanName,
            email: cleanEmail,
            passwordHash
        });

        // Automatically log in the newly registered user
        await createUserSession(req, user._id);

        return res.status(201).json({
            message: "Account created successfully.",
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email
            }
        });

    } catch (error) {
        // Handle duplicate email race conditions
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

// ================================
// LOGIN
// POST /api/auth/login
// ================================

router.post("/login", authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body || {};

        // Validate input types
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

        // Find user and retrieve password hash
        const user = await User.findOne({
            email: cleanEmail
        }).select("+passwordHash");

        // Verify account and password
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({
                message: "Invalid email or password."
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

// ================================
// CHECK AUTHENTICATION
// GET /api/auth/me
// ================================

router.get("/me", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(200).json({
                authenticated: false
            });
        }

        const user = await User.findById(req.session.userId)
            .select("fullName email createdAt");

        if (!user) {
            return res.status(200).json({
                authenticated: false
            });
        }

        return res.status(200).json({
            authenticated: true,
            user
        });

    } catch (error) {
        console.error("Authentication check error:", error.message);

        return res.status(500).json({
            message: "Unable to verify authentication."
        });
    }
});

// ================================
// LOGOUT
// POST /api/auth/logout
// ================================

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