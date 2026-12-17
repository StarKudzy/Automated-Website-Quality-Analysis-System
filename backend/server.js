// Import required packages
const express = require("express");
const path = require("path");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const helmet = require("helmet");

require("dotenv").config({
    path: path.join(__dirname, ".env")
});

// Import database connection
const connectDB = require("./config/db");

// Create Express application
const app = express();

// Set server port
const PORT = process.env.PORT || 3000;

// Ensure session secret exists
if (!process.env.SESSION_SECRET) {
    console.error("SESSION_SECRET is missing from .env");
    process.exit(1);
}

// Trust the hosting proxy in production (e.g. Render)
if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

// Security and request middleware
app.use(helmet({
    contentSecurityPolicy: false
}));

app.use(express.json({ limit: "10kb" }));

// Serve frontend files
app.use(express.static(path.join(__dirname, "../frontend")));

// Configure authentication sessions
app.use(session({
    name: "launchready.sid",
    secret: process.env.SESSION_SECRET,

    resave: false,
    saveUninitialized: false,

    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "sessions",
        ttl: 14 * 24 * 60 * 60
    }),

    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 14 * 24 * 60 * 60 * 1000
    }
}));

// Authentication routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/audits", require("./routes/audits"));

// Test route
app.get("/api/test", (req, res) => {
    res.json({
        message: "LaunchReady QA backend is working!"
    });
});

// Start server after connecting to MongoDB
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(
                `LaunchReady QA running at http://localhost:${PORT}`
            );
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();