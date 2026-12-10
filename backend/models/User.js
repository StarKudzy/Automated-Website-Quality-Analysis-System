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
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please enter a valid email"]
    },

    // Stores the hashed password, never the original password
    passwordHash: {
        type: String,
        required: true,
        select: false
    }

}, {
    timestamps: true
});

// Create and export the User model
const User = mongoose.model("User", userSchema);

module.exports = User;