// Import Mongoose
const mongoose = require("mongoose");

// Define the User Schema
const userSchema = new mongoose.Schema({

    // User's full name
    fullName: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 80
    },

    // User's email address
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        match: [
            /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/,
            "Please enter a valid email"
        ]
    },

    // Stores the hashed password
    passwordHash: {
        type: String,
        required: true,
        select: false
    },

    // Email verification status
    emailVerified: {
        type: Boolean,
        default: false
    },

    // Hashed email verification token
    emailVerificationTokenHash: {
        type: String,
        select: false
    },

    // Verification token expiration
    emailVerificationExpires: {
        type: Date,
        select: false
    }

}, {
    timestamps: true
});

// Create and export the User model
const User = mongoose.model("User", userSchema);

module.exports = User;