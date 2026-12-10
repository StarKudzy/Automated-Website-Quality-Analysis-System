"use strict";

const User = require("../models/User");

// Protect routes that require an authenticated user
const requireAuth = async (req, res, next) => {

    try {

        // Check whether a valid session exists
        if (!req.session || !req.session.userId) {
            return res.status(401).json({
                message: "Authentication required. Please log in."
            });
        }

        // Retrieve the user associated with the session
        const user = await User.findById(req.session.userId)
            .select("fullName email emailVerified");

        // Reject missing or unverified accounts
        if (!user || !user.emailVerified) {

            req.session.destroy((error) => {

                if (error) {
                    console.error(
                        "Session destruction error:",
                        error.message
                    );
                }

                res.clearCookie("launchready.sid", {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === "production",
                    sameSite: "lax",
                    path: "/"
                });

                return res.status(401).json({
                    message: "Your session is invalid. Please log in again."
                });

            });

            return;
        }

        // Make authenticated user available to protected routes
        req.user = user;

        // Continue to the requested route
        next();

    } catch (error) {

        console.error(
            "Authentication middleware error:",
            error.message
        );

        return res.status(500).json({
            message: "Unable to verify your authentication."
        });

    }

};

module.exports = requireAuth;