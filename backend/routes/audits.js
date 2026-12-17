"use strict";

const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");

const Audit = require("../models/Audit");
const requireAuth = require("../middleware/authMiddleware");

const {
    runWebsiteAudit
} = require("../services/audit/auditService");

const router = express.Router();

// Limit repeated audit requests
const auditLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many audit requests. Please try again later."
    }
});

// Protect all audit routes
router.use(requireAuth);

// Validate submitted website URL
const validateSubmittedUrl = (input) => {
    if (typeof input !== "string" || !input.trim()) {
        return {
            valid: false,
            message: "Please enter a website URL."
        };
    }

    const value = input.trim();

    if (value.length > 2048) {
        return {
            valid: false,
            message: "The website URL is too long."
        };
    }

    try {
        const parsed = new URL(value);

        if (!["http:", "https:"].includes(parsed.protocol)) {
            return {
                valid: false,
                message: "Only HTTP and HTTPS websites are supported."
            };
        }

        if (parsed.username || parsed.password) {
            return {
                valid: false,
                message: "URLs containing login credentials are not allowed."
            };
        }

        return {
            valid: true,
            url: parsed.href
        };

    } catch {
        return {
            valid: false,
            message: "Please enter a valid website URL, including https://."
        };
    }
};

// POST /api/audits
// Run a new website audit and save its results
router.post("/", auditLimiter, async (req, res) => {
    let auditRecord;

    try {
        const submittedUrl = req.body.url || req.body.websiteUrl;

        const validation = validateSubmittedUrl(submittedUrl);

        if (!validation.valid) {
            return res.status(400).json({
                message: validation.message
            });
        }

        // Create an initial audit record
        auditRecord = await Audit.create({
            userId: req.user._id,
            requestedUrl: validation.url,
            status: "running"
        });

        console.log(
            `Starting audit ${auditRecord._id} for ${validation.url}`
        );

        // Run all six assessment modules
        const result = await runWebsiteAudit(validation.url);

        // Update the database with actual results
        auditRecord.finalUrl = result.finalUrl || null;
        auditRecord.status = result.status;
        auditRecord.overallScore = result.overallScore;
        auditRecord.scoreOutOf = result.scoreOutOf || 100;
        auditRecord.httpStatus = result.httpStatus || null;
        auditRecord.summary = result.summary || {};
        auditRecord.categories = result.categories || {};
        auditRecord.scoring = result.scoring || null;
        auditRecord.assessmentErrors = result.errors || {};
        auditRecord.browser = result.browser || {};
        auditRecord.timing = result.timing || {};

        await auditRecord.save();

        console.log(
            `Audit ${auditRecord._id} completed with status: ${result.status}`
        );

        return res.status(
            result.status === "failed" ? 422 : 201
        ).json({
            message: result.status === "failed"
                ? "The website audit could not be completed."
                : "Website audit completed successfully.",

            auditId: auditRecord._id,
            audit: auditRecord
        });

    } catch (error) {
        console.error("Website audit route error:", error);

        // Save failed audit if a record was already created
        if (auditRecord) {
            try {
                auditRecord.status = "failed";

                auditRecord.assessmentErrors = {
                    general: {
                        message: error.message || "Audit failed."
                    }
                };

                await auditRecord.save();

            } catch (saveError) {
                console.error(
                    "Failed to save audit error:",
                    saveError.message
                );
            }
        }

        return res.status(500).json({
            message: "An error occurred while running the website audit.",
            auditId: auditRecord ? auditRecord._id : null
        });
    }
});

// GET /api/audits
// Retrieve the authenticated user's audit history
router.get("/", async (req, res) => {
    try {
        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const skip = (page - 1) * limit;

        const filter = {
            userId: req.user._id
        };

        const [audits, totalAudits] = await Promise.all([
            Audit.find(filter)
                .select(
                    "requestedUrl finalUrl status overallScore scoreOutOf httpStatus summary timing createdAt updatedAt"
                )
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Audit.countDocuments(filter)
        ]);

        return res.status(200).json({
            audits,

            pagination: {
                currentPage: page,
                totalPages: Math.ceil(totalAudits / limit),
                totalAudits,
                limit
            }
        });

    } catch (error) {
        console.error("Audit history error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve audit history."
        });
    }
});

// GET /api/audits/:id
// Retrieve one audit belonging to the authenticated user
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid audit ID."
            });
        }

        const audit = await Audit.findOne({
            _id: id,
            userId: req.user._id
        })
            .select("-__v -userId")
            .lean();

        if (!audit) {
            return res.status(404).json({
                message: "Audit not found."
            });
        }

        return res.status(200).json({
            audit
        });

    } catch (error) {
        console.error("Audit retrieval error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve this audit."
        });
    }
});

module.exports = router;