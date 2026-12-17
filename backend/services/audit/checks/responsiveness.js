"use strict";

// Viewport sizes used during the responsiveness assessment
const VIEWPORTS = [
    { name: "mobile", width: 375, height: 812 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "desktop", width: 1365, height: 900 }
];

// Wait for the browser to finish recalculating the layout
const waitForLayout = async (page) => {
    await page.evaluate(() => new Promise((resolve) => {
        requestAnimationFrame(() => {
            requestAnimationFrame(resolve);
        });
    }));
};

// Inspect the page at the current viewport size
const inspectViewport = async (page) => {
    return page.evaluate(() => {
        const documentElement = document.documentElement;
        const body = document.body;

        const viewportWidth =
            documentElement.clientWidth || window.innerWidth;

        const documentWidth = Math.max(
            documentElement.scrollWidth,
            body ? body.scrollWidth : 0
        );

        const overflowPixels = Math.max(
            0,
            documentWidth - viewportWidth
        );

        const viewportMeta = document.querySelector(
            'meta[name="viewport"]'
        );

        // Check whether an element belongs to a scrollable container
        const hasScrollableAncestor = (element) => {
            let ancestor = element.parentElement;

            while (ancestor && ancestor !== body) {
                const style = window.getComputedStyle(ancestor);

                const isHorizontallyScrollable =
                    ["auto", "scroll"].includes(style.overflowX) &&
                    ancestor.scrollWidth > ancestor.clientWidth + 1;

                if (isHorizontallyScrollable) {
                    const rect = ancestor.getBoundingClientRect();

                    const containerFitsViewport =
                        rect.left >= -2 &&
                        rect.right <= viewportWidth + 2;

                    if (containerFitsViewport) {
                        return true;
                    }
                }

                ancestor = ancestor.parentElement;
            }

            return false;
        };

        // Find elements extending beyond the viewport
        const overflowingElements = Array.from(
            document.querySelectorAll("body *")
        ).filter((element) => {
            const style = window.getComputedStyle(element);

            if (
                style.display === "none" ||
                style.visibility === "hidden" ||
                Number(style.opacity) === 0
            ) {
                return false;
            }

            const rect = element.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return false;
            }

            const extendsOutsideViewport =
                rect.right > viewportWidth + 2 ||
                rect.left < -2;

            if (!extendsOutsideViewport) {
                return false;
            }

            return !hasScrollableAncestor(element);
        });

        const describeElement = (element) => {
            let selector = element.tagName.toLowerCase();

            if (element.id) {
                selector += `#${element.id}`;
            } else if (element.classList.length > 0) {
                selector += "." +
                    Array.from(element.classList)
                        .slice(0, 2)
                        .join(".");
            }

            const rect = element.getBoundingClientRect();

            return {
                selector: selector.slice(0, 120),
                width: Math.round(rect.width),
                left: Math.round(rect.left),
                right: Math.round(rect.right)
            };
        };

        return {
            viewportWidth,
            viewportHeight: window.innerHeight,
            documentWidth,
            horizontalOverflow: overflowPixels > 1,
            overflowPixels,

            viewportMetaPresent: Boolean(viewportMeta),

            viewportMetaContent: viewportMeta
                ? viewportMeta.getAttribute("content")
                : null,

            outOfViewportElementCount: overflowingElements.length,

            outOfViewportElements: overflowingElements
                .slice(0, 10)
                .map(describeElement)
        };
    });
};

// Main responsiveness assessment
const analyzeResponsiveness = async (page) => {
    if (!page || page.isClosed()) {
        throw new Error("A valid browser page is required.");
    }

    const originalViewport = page.viewportSize();

    if (!originalViewport) {
        throw new Error(
            "A fixed browser viewport is required for responsiveness testing."
        );
    }

    const viewportResults = [];

    try {
        for (const viewport of VIEWPORTS) {
            await page.setViewportSize({
                width: viewport.width,
                height: viewport.height
            });

            await waitForLayout(page);

            const result = await inspectViewport(page);

            viewportResults.push({
                name: viewport.name,
                width: viewport.width,
                height: viewport.height,
                ...result
            });
        }
    } finally {
        if (!page.isClosed()) {
            await page.setViewportSize(originalViewport);
        }
    }

    const overflowingViewports = viewportResults.filter(
        (viewport) => viewport.horizontalOverflow
    );

    const mobileResult = viewportResults.find(
        (viewport) => viewport.name === "mobile"
    );

    const tabletResult = viewportResults.find(
        (viewport) => viewport.name === "tablet"
    );

    const desktopResult = viewportResults.find(
        (viewport) => viewport.name === "desktop"
    );

    const viewportMetaPresent =
        viewportResults.length > 0 &&
        viewportResults.every(
            (viewport) => viewport.viewportMetaPresent
        );

    const findings = [];

    if (overflowingViewports.length > 0) {
        let severity = "low";

        if (mobileResult.horizontalOverflow) {
            severity = "high";
        } else if (tabletResult.horizontalOverflow) {
            severity = "medium";
        }

        findings.push({
            id: "horizontal-overflow",
            severity,
            message:
                `Horizontal overflow detected at ${overflowingViewports.length} viewport(s).`,
            recommendation:
                "Review affected layouts, element widths and CSS overflow rules to prevent unwanted horizontal scrolling.",
            details: overflowingViewports.map((viewport) => ({
                viewport: viewport.name,
                viewportWidth: viewport.viewportWidth,
                documentWidth: viewport.documentWidth,
                overflowPixels: viewport.overflowPixels,
                affectedElements: viewport.outOfViewportElements
            }))
        });
    }

    if (!viewportMetaPresent) {
        findings.push({
            id: "missing-viewport-meta",
            severity: "medium",
            message:
                "The page does not declare a viewport meta tag.",
            recommendation:
                'Add <meta name="viewport" content="width=device-width, initial-scale=1.0"> to the document head to support correct mobile viewport sizing.',
            details: null
        });
    }

    return {
        category: "responsiveness",
        pageUrl: page.url(),

        summary: {
            totalViewportsTested: viewportResults.length,
            viewportsWithHorizontalOverflow:
                overflowingViewports.length,
            mobileHorizontalOverflow:
                mobileResult.horizontalOverflow,
            tabletHorizontalOverflow:
                tabletResult.horizontalOverflow,
            desktopHorizontalOverflow:
                desktopResult.horizontalOverflow,
            viewportMetaPresent,

            totalOutOfViewportElements:
                viewportResults.reduce(
                    (total, viewport) =>
                        total + viewport.outOfViewportElementCount,
                    0
                )
        },

        viewports: viewportResults,
        findings,
        measuredAt: new Date().toISOString()
    };
};

module.exports = {
    analyzeResponsiveness
};