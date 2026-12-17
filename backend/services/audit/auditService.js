"use strict";

// Browser service
const {
    openAuditPage
} = require("./browserService");

// Assessment modules
const {
    analyzePerformance
} = require("./checks/performance");

const {
    analyzeAccessibility
} = require("./checks/accessibility");

const {
    analyzeSEO
} = require("./checks/seo");

const {
    analyzeFunctionality
} = require("./checks/functionality");

const {
    analyzeResponsiveness
} = require("./checks/responsiveness");

const {
    analyzeSecurity
} = require("./checks/security");

// Scoring service
const {
    calculateAuditScore
} = require("./scoringService");

// Convert Axe violations into standard scoring findings
const normalizeAccessibilityResults = (result) => {
    const violations = Array.isArray(result.violations)
        ? result.violations
        : [];

    const findings = violations.map((violation, index) => ({
        id: violation.id || `accessibility-${index + 1}`,

        severity: violation.impact || "medium",

        message:
            violation.description ||
            violation.help ||
            "Accessibility violation detected.",

        recommendation:
            violation.help ||
            "Review and resolve this accessibility violation.",

        affectedNodeCount:
            Number.isFinite(violation.affectedNodeCount)
                ? violation.affectedNodeCount
                : Array.isArray(violation.nodes)
                    ? violation.nodes.length
                    : 1,

        details: {
            helpUrl: violation.helpUrl || null,
            tags: violation.tags || [],
            nodes: violation.nodes || []
        }
    }));

    return {
        ...result,
        findings
    };
};

// Main audit orchestration function
const runWebsiteAudit = async (inputUrl) => {
    if (
        typeof inputUrl !== "string" ||
        !inputUrl.trim()
    ) {
        throw new Error("A valid website URL is required.");
    }

    const startedAt = Date.now();
    const startedAtISO = new Date(startedAt).toISOString();

    let audit = null;

    const results = {};
    const errors = {};

    try {
        // Open and validate the website
        // browserService performs URL safety validation
        audit = await openAuditPage(inputUrl.trim());

        const page = audit.page;
        const response = audit.response;

        // Run one assessment module at a time
        const runCheck = async (category, checkFunction) => {
            try {
                const result = await checkFunction();

                if (
                    !result ||
                    typeof result !== "object" ||
                    !Array.isArray(result.findings)
                ) {
                    throw new Error(
                        "The assessment returned an invalid result."
                    );
                }

                results[category] = result;

            } catch (error) {
                console.error(
                    `${category} assessment failed:`,
                    error.message
                );

                errors[category] = {
                    message: error.message || "Assessment failed."
                };
            }
        };

        // 1. Performance assessment
        await runCheck(
            "performance",
            () => analyzePerformance(page)
        );

        // 2. Accessibility assessment
        try {
            const accessibilityResult =
                await analyzeAccessibility(page);

            results.accessibility =
                normalizeAccessibilityResults(
                    accessibilityResult
                );

        } catch (error) {
            console.error(
                "Accessibility assessment failed:",
                error.message
            );

            errors.accessibility = {
                message: error.message || "Assessment failed."
            };
        }

        // 3. SEO assessment
        await runCheck(
            "seo",
            () => analyzeSEO(page)
        );

        // 4. Functionality assessment
        await runCheck(
            "functionality",
            () => analyzeFunctionality(page)
        );

        // 5. Responsiveness assessment
        await runCheck(
            "responsiveness",
            () => analyzeResponsiveness(page)
        );

        // 6. Security assessment
        await runCheck(
            "security",
            () => analyzeSecurity(page, response)
        );

        // Calculate score using successfully completed categories
        let scoring = null;

        if (Object.keys(results).length > 0) {
            scoring = calculateAuditScore(results);
        }

        const completedAt = Date.now();

        const requestCount =
            typeof audit.getRequestCount === "function"
                ? audit.getRequestCount()
                : null;

        return {
            requestedUrl: inputUrl.trim(),

            finalUrl: page.url(),

            httpStatus: response
                ? response.status()
                : null,

            status: scoring
                ? scoring.status
                : "failed",

            overallScore: scoring
                ? scoring.overallScore
                : null,

            scoreOutOf: 100,

            summary: scoring
                ? scoring.summary
                : {
                    totalCategories: 6,
                    completedCategories: 0,
                    missingCategories: 6,
                    totalFindings: 0
                },

            categories: results,

            scoring,

            errors,

            browser: {
                requestCount
            },

            timing: {
                startedAt: startedAtISO,
                completedAt: new Date(completedAt).toISOString(),
                durationMs: completedAt - startedAt
            }
        };

    } finally {
        // Always close the browser after the assessment
        if (audit && typeof audit.close === "function") {
            try {
                await audit.close();
            } catch (error) {
                console.error(
                    "Browser cleanup failed:",
                    error.message
                );
            }
        }
    }
};

module.exports = {
    runWebsiteAudit,
    normalizeAccessibilityResults
};