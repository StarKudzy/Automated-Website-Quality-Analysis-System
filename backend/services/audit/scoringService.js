"use strict";

// Weight assigned to each assessment category
const CATEGORY_WEIGHTS = {
    performance: 20,
    accessibility: 20,
    seo: 15,
    functionality: 15,
    responsiveness: 15,
    security: 15
};

// Base point deductions based on finding severity
const SEVERITY_PENALTIES = {
    critical: 20,
    high: 15,
    serious: 12,
    medium: 8,
    moderate: 6,
    low: 3,
    minor: 2,
    info: 1
};

// Maximum additional penalty for repeated occurrences
const MAX_OCCURRENCE_BONUS = 5;

// Determine finding severity
const getFindingSeverity = (finding) => {
    const severity = (
        finding.severity ||
        finding.impact ||
        finding.priority ||
        "medium"
    ).toLowerCase();

    return SEVERITY_PENALTIES[severity] !== undefined
        ? severity
        : "medium";
};

// Determine how many affected items a finding represents
const getOccurrenceCount = (finding) => {
    const details = finding.details;

    if (Number.isFinite(finding.affectedNodeCount)) {
        return Math.max(1, finding.affectedNodeCount);
    }

    if (Number.isFinite(finding.count)) {
        return Math.max(1, finding.count);
    }

    if (Number.isFinite(finding.occurrences)) {
        return Math.max(1, finding.occurrences);
    }

    if (Array.isArray(details)) {
        return Math.max(1, details.length);
    }

    if (details && typeof details === "object") {
        const numericCount = [
            details.count,
            details.total,
            details.affectedNodeCount
        ].find(Number.isFinite);

        if (numericCount !== undefined) {
            return Math.max(1, numericCount);
        }

        const arrays = [
            details.resources,
            details.links,
            details.brokenLinks,
            details.affectedElements,
            details.nodes,
            details.items,
            details.elements
        ];

        for (const items of arrays) {
            if (Array.isArray(items)) {
                return Math.max(1, items.length);
            }
        }
    }

    return 1;
};

// Calculate the score for one assessment category
const calculateCategoryScore = (category, result) => {
    if (!CATEGORY_WEIGHTS[category]) {
        throw new Error(`Unknown assessment category: ${category}`);
    }

    if (!result || !Array.isArray(result.findings)) {
        throw new Error(
            `Valid findings are required for ${category}.`
        );
    }

    let totalDeduction = 0;

    const deductions = result.findings.map((finding) => {
        const severity = getFindingSeverity(finding);

        const occurrences = Math.min(
            getOccurrenceCount(finding),
            100
        );

        const basePenalty = SEVERITY_PENALTIES[severity];

        // Apply one base penalty per finding
        const occurrenceBonus = Math.min(
            MAX_OCCURRENCE_BONUS,
            Math.max(0, occurrences - 1)
        );

        const pointsDeducted =
            basePenalty + occurrenceBonus;

        totalDeduction += pointsDeducted;

        return {
            id: finding.id || finding.ruleId || "unnamed-finding",
            message: finding.message || "Assessment finding",
            severity,
            occurrences,
            basePenalty,
            occurrenceBonus,
            pointsDeducted
        };
    });

    totalDeduction = Math.min(100, totalDeduction);

    const score = Math.max(
        0,
        100 - totalDeduction
    );

    const weight = CATEGORY_WEIGHTS[category];

    return {
        score,
        weight,

        weightedContribution: Number(
            (score * weight / 100).toFixed(2)
        ),

        totalFindings: result.findings.length,
        totalDeduction,
        deductions
    };
};

// Normalize assessment results
const normalizeResults = (categoryResults) => {
    const results = new Map();

    if (Array.isArray(categoryResults)) {
        for (const result of categoryResults) {
            if (result && result.category) {
                results.set(result.category, result);
            }
        }
    } else {
        for (const [category, result] of Object.entries(categoryResults)) {
            if (result && typeof result === "object") {
                results.set(
                    result.category || category,
                    result
                );
            }
        }
    }

    return results;
};

// Calculate overall website quality score
const calculateAuditScore = (categoryResults) => {
    if (
        !categoryResults ||
        typeof categoryResults !== "object"
    ) {
        throw new Error(
            "Valid assessment results are required."
        );
    }

    const results = normalizeResults(categoryResults);

    const categoryScores = {};

    let weightedTotal = 0;
    let includedWeight = 0;
    let totalFindings = 0;
    let totalDeductions = 0;

    const completedCategories = [];
    const missingCategories = [];

    for (const category of Object.keys(CATEGORY_WEIGHTS)) {
        const result = results.get(category);

        if (
            !result ||
            !Array.isArray(result.findings)
        ) {
            missingCategories.push(category);
            continue;
        }

        const categoryScore = calculateCategoryScore(
            category,
            result
        );

        categoryScores[category] = categoryScore;

        completedCategories.push(category);

        weightedTotal += categoryScore.weightedContribution;

        includedWeight += CATEGORY_WEIGHTS[category];

        totalFindings += categoryScore.totalFindings;

        totalDeductions += categoryScore.totalDeduction;
    }

    if (includedWeight === 0) {
        throw new Error(
            "No valid assessment categories are available for scoring."
        );
    }

    // Normalize based on completed category weights
    const overallScore = Math.round(
        (weightedTotal / includedWeight) * 100
    );

    return {
        overallScore,
        scoreOutOf: 100,

        status: missingCategories.length === 0
            ? "completed"
            : "partial",

        completedCategories,
        missingCategories,

        summary: {
            totalCategories: Object.keys(CATEGORY_WEIGHTS).length,
            completedCategories: completedCategories.length,
            missingCategories: missingCategories.length,
            totalFindings,
            totalDeductions,
            includedWeight
        },

        weights: CATEGORY_WEIGHTS,

        categoryScores,

        scoringMethod: {
            type: "rule-based weighted scoring",

            description:
                "Each category starts at 100 points. A base penalty is applied once per finding according to severity. Additional affected occurrences receive a capped penalty. Category scores are combined using their assigned weights."
        },

        calculatedAt: new Date().toISOString()
    };
};

module.exports = {
    calculateAuditScore,
    calculateCategoryScore,
    CATEGORY_WEIGHTS,
    SEVERITY_PENALTIES
};