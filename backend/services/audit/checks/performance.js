"use strict";

// Analyse actual browser performance measurements
const analyzePerformance = async (page) => {

    if (!page || page.isClosed()) {
        throw new Error("A valid browser page is required.");
    }

    // Collect performance measurements from the browser
    const metrics = await page.evaluate(async () => {

        const navigation =
            performance.getEntriesByType("navigation")[0];

        const paintEntries =
            performance.getEntriesByType("paint");

        // Round timing values to two decimal places
        const round = (value) => {
            return value === null ? null : Number(value.toFixed(2));
        };

        // Calculate timing differences
        const duration = (end, start) => {
            if (!end || end < start) return null;
            return round(end - start);
        };

        // Collect buffered performance entries
        const collectEntries = (entryType) => {

            return new Promise((resolve) => {

                if (
                    !window.PerformanceObserver ||
                    !PerformanceObserver.supportedEntryTypes?.includes(entryType)
                ) {
                    resolve([]);
                    return;
                }

                const entries = [];
                let observer;

                try {

                    observer = new PerformanceObserver((list) => {
                        entries.push(...list.getEntries());
                    });

                    observer.observe({
                        type: entryType,
                        buffered: true
                    });

                    setTimeout(() => {
                        observer.disconnect();
                        resolve(entries);
                    }, 50);

                } catch (error) {

                    if (observer) observer.disconnect();
                    resolve([]);

                }

            });

        };

        // Collect advanced performance entries
        const [
            lcpEntries,
            layoutShiftEntries,
            longTaskEntries
        ] = await Promise.all([

            collectEntries("largest-contentful-paint"),
            collectEntries("layout-shift"),
            collectEntries("longtask")

        ]);

        // Calculate Largest Contentful Paint
        const lcp = lcpEntries.length
            ? Math.max(...lcpEntries.map(entry => entry.startTime))
            : null;

        // Calculate Cumulative Layout Shift
        const validShifts = layoutShiftEntries
            .filter(entry => !entry.hadRecentInput)
            .sort((a, b) => a.startTime - b.startTime);

        let currentSessionValue = 0;
        let currentSessionStart = 0;
        let previousShiftTime = 0;
        let cls = 0;

        for (const entry of validShifts) {

            if (
                currentSessionValue === 0 ||
                entry.startTime - previousShiftTime >= 1000 ||
                entry.startTime - currentSessionStart >= 5000
            ) {

                currentSessionValue = entry.value;
                currentSessionStart = entry.startTime;

            } else {

                currentSessionValue += entry.value;

            }

            previousShiftTime = entry.startTime;

            cls = Math.max(cls, currentSessionValue);

        }

        // Calculate Total Blocking Time
        const tbt = longTaskEntries.reduce((total, entry) => {
            return total + Math.max(0, entry.duration - 50);
        }, 0);

        // Extract paint timings
        const firstPaint = paintEntries.find(
            entry => entry.name === "first-paint"
        );

        const firstContentfulPaint = paintEntries.find(
            entry => entry.name === "first-contentful-paint"
        );

        // Collect resource information
        const resources = performance.getEntriesByType("resource");

        const totalResourceTransferSize = resources.reduce(
            (total, resource) => {
                return total + (resource.transferSize || 0);
            },
            0
        );

        return {

            timeToFirstByte: navigation
                ? duration(navigation.responseStart, navigation.requestStart)
                : null,

            dnsLookup: navigation
                ? duration(
                    navigation.domainLookupEnd,
                    navigation.domainLookupStart
                )
                : null,

            tcpConnection: navigation
                ? duration(
                    navigation.connectEnd,
                    navigation.connectStart
                )
                : null,

            tlsNegotiation: navigation &&
                navigation.secureConnectionStart > 0
                ? duration(
                    navigation.connectEnd,
                    navigation.secureConnectionStart
                )
                : null,

            firstPaint: firstPaint
                ? round(firstPaint.startTime)
                : null,

            firstContentfulPaint: firstContentfulPaint
                ? round(firstContentfulPaint.startTime)
                : null,

            largestContentfulPaint: lcp !== null
                ? round(lcp)
                : null,

            cumulativeLayoutShift: round(cls),

            totalBlockingTime: round(tbt),

            domContentLoaded: navigation
                ? round(navigation.domContentLoadedEventEnd)
                : null,

            pageLoadTime: navigation &&
                navigation.loadEventEnd > 0
                ? round(navigation.loadEventEnd)
                : null,

            resourceCount: resources.length,

            totalResourceTransferSizeBytes:
                totalResourceTransferSize

        };

    });

    // Generate findings from measured values
    const findings = [];

    const checkThreshold = (
        name,
        value,
        warningThreshold,
        poorThreshold,
        unit,
        description
    ) => {

        if (value === null) return;

        if (value > poorThreshold) {

            findings.push({
                metric: name,
                severity: "high",
                value,
                unit,
                message: description
            });

        } else if (value > warningThreshold) {

            findings.push({
                metric: name,
                severity: "medium",
                value,
                unit,
                message: description
            });

        }

    };

    checkThreshold(
        "First Contentful Paint",
        metrics.firstContentfulPaint,
        1800,
        3000,
        "ms",
        "The first visible content takes too long to appear."
    );

    checkThreshold(
        "Largest Contentful Paint",
        metrics.largestContentfulPaint,
        2500,
        4000,
        "ms",
        "The main page content takes too long to load."
    );

    checkThreshold(
        "Cumulative Layout Shift",
        metrics.cumulativeLayoutShift,
        0.1,
        0.25,
        "",
        "The page layout shifts unexpectedly during loading."
    );

    checkThreshold(
        "Total Blocking Time",
        metrics.totalBlockingTime,
        200,
        600,
        "ms",
        "Long-running browser tasks are delaying page responsiveness."
    );

    checkThreshold(
        "Time to First Byte",
        metrics.timeToFirstByte,
        800,
        1800,
        "ms",
        "The server is taking too long to respond."
    );

    return {

        category: "performance",

        metrics,

        findings,

        measuredAt: new Date().toISOString()

    };

};

module.exports = {
    analyzePerformance
};