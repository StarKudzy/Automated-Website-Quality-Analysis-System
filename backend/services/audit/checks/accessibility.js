"use strict";

const AxeBuilder = require("@axe-core/playwright").default;

// WCAG standards to include in the automated scan
const WCAG_TAGS = [
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
    "wcag22aa"
];

// Limit the number of HTML elements returned per violation
const MAX_NODES_PER_VIOLATION = 25;

// Analyse accessibility using Axe-core
const analyzeAccessibility = async (page) => {

    if (!page || page.isClosed()) {
        throw new Error("A valid browser page is required.");
    }

    // Run the accessibility scan
    const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .analyze();

    // Track violation severity
    const impactCounts = {
        critical: 0,
        serious: 0,
        moderate: 0,
        minor: 0,
        unknown: 0
    };

    // Format individual accessibility violations
    const violations = results.violations.map((violation) => {

        const impact = violation.impact || "unknown";

        impactCounts[impact] =
            (impactCounts[impact] || 0) + 1;

        return {

            id: violation.id,

            impact,

            description: violation.description,

            help: violation.help,

            helpUrl: violation.helpUrl,

            tags: violation.tags,

            affectedNodeCount: violation.nodes.length,

            nodes: violation.nodes
                .slice(0, MAX_NODES_PER_VIOLATION)
                .map((node) => ({

                    target: node.target,

                    html: node.html,

                    failureSummary:
                        node.failureSummary || null

                }))

        };

    });

    // Collect checks that require further investigation
    const incomplete = results.incomplete.map((rule) => ({

        id: rule.id,

        impact: rule.impact || "unknown",

        description: rule.description,

        help: rule.help,

        helpUrl: rule.helpUrl,

        affectedNodeCount: rule.nodes.length,

        targets: rule.nodes
            .slice(0, MAX_NODES_PER_VIOLATION)
            .map((node) => node.target)

    }));

    // Return structured accessibility results
    return {

        category: "accessibility",

        standard: "WCAG 2.2 AA",

        pageUrl: page.url(),

        summary: {

            totalViolations: violations.length,

            critical: impactCounts.critical,

            serious: impactCounts.serious,

            moderate: impactCounts.moderate,

            minor: impactCounts.minor,

            totalPassedRules: results.passes.length,

            incompleteRules: incomplete.length,

            inapplicableRules: results.inapplicable.length

        },

        violations,

        incomplete,

        measuredAt: new Date().toISOString()

    };

};

module.exports = {
    analyzeAccessibility
};