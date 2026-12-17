"use strict";

const mongoose = require("mongoose");

const auditSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        requestedUrl: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2048
        },

        finalUrl: {
            type: String,
            trim: true,
            maxlength: 2048,
            default: null
        },

        status: {
            type: String,
            enum: ["running", "completed", "partial", "failed"],
            default: "running",
            required: true
        },

        overallScore: {
            type: Number,
            min: 0,
            max: 100,
            default: null
        },

        scoreOutOf: {
            type: Number,
            default: 100
        },

        httpStatus: {
            type: Number,
            default: null
        },

        summary: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        },

        categories: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        },

        scoring: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        // Renamed to avoid Mongoose reserved property warning
        assessmentErrors: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        },

        browser: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        },

        timing: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        }
    },
    {
        timestamps: true,
        minimize: false
    }
);

// User audit history, newest first
auditSchema.index({
    userId: 1,
    createdAt: -1
});

// Filter audits by user and status
auditSchema.index({
    userId: 1,
    status: 1
});

const Audit = mongoose.model("Audit", auditSchema);

module.exports = Audit;