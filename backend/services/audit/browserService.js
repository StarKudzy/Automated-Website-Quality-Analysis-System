"use strict";

const { chromium } = require("playwright");
const { validateAuditUrl } = require("./urlSafety");

// Browser configuration
const MAX_REQUESTS = 150;
const NAVIGATION_TIMEOUT = 30000;
const DEFAULT_TIMEOUT = 10000;

// Open a website safely for assessment
const openAuditPage = async (inputUrl) => {

    let browser;

    try {

        // Validate the submitted website before launching Chromium
        const validatedTarget = await validateAuditUrl(inputUrl);

        // Launch Chromium
        browser = await chromium.launch({
            headless: true,
            args: [
                "--disable-dev-shm-usage"
            ]
        });

        // Create an isolated browser context
        const context = await browser.newContext({

            acceptDownloads: false,

            serviceWorkers: "block",

            ignoreHTTPSErrors: false,

            viewport: {
                width: 1365,
                height: 900
            },

            deviceScaleFactor: 1

        });

        // Create a new browser page
        const page = await context.newPage();

        // Track the number of outgoing requests
        let requestCount = 0;

        // Intercept browser requests
        await context.route("**/*", async (route) => {

            requestCount++;

            // Prevent excessive network requests
            if (requestCount > MAX_REQUESTS) {
                await route.abort("blockedbyclient");
                return;
            }

            const requestUrl = route.request().url();

            try {

                const parsedUrl = new URL(requestUrl);

                // Only permit HTTP and HTTPS requests
                if (
                    parsedUrl.protocol !== "http:" &&
                    parsedUrl.protocol !== "https:"
                ) {
                    await route.abort("blockedbyclient");
                    return;
                }

                // Validate every requested destination
                // This also checks redirected destinations
                await validateAuditUrl(requestUrl);

                // Allow the request if validation succeeds
                await route.continue();

            } catch (error) {

                // Block requests to unsafe destinations
                await route.abort("blockedbyclient");

            }

        });

        // Configure timeouts
        page.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT);
        page.setDefaultTimeout(DEFAULT_TIMEOUT);

        // Navigate to the submitted website
        const response = await page.goto(validatedTarget.url, {
            waitUntil: "domcontentloaded",
            timeout: NAVIGATION_TIMEOUT
        });

        // Return browser resources and assessment information
        return {

            browser,
            context,
            page,
            response,

            getRequestCount: () => requestCount,

            close: async () => {
                await browser.close();
            }

        };

    } catch (error) {

        // Close Chromium if something goes wrong
        if (browser) {
            await browser.close().catch(() => {});
        }

        throw error;

    }

};

// Export browser service
module.exports = {
    openAuditPage
};