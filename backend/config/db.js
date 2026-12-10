// Import mongoose
const mongoose = require("mongoose");

// Function to connect to MongoDB
const connectDB = async () => {

    try {

        // Connect using the URI stored in .env
        const conn = await mongoose.connect(
            process.env.MONGODB_URI
        );

        console.log(`MongoDB connected: ${conn.connection.host}`);

    } catch (error) {

        console.error("MongoDB connection failed:", error.message);

        process.exit(1);
    }
};

// Export the connection function
module.exports = connectDB;