// Import required packages
const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

// Create Express application
const app = express();

// Set server port
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
// Serve our frontend HTML, CSS and JavaScript files
app.use(express.static(path.join(__dirname, "../frontend")));

// Test route
app.get("/api/test", (req, res) => {
    res.json({
        message: "LaunchReady QA backend is working!"
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`LaunchReady QA running at http://localhost:${PORT}`);
});