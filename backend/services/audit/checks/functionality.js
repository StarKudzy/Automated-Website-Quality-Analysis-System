"use strict";

const http = require("node:http");
const https = require("node:https");
const net = require("node:net");

const { validateAuditUrl } = require("../urlSafety");

// Assessment limits
const REQUEST_TIMEOUT = 7000;
const MAX_LINKS = 50;
const MAX_CONCURRENT_REQUESTS = 5;

// Make an HTTP request without automatically following redirects
const checkUrl = async (targetUrl, method = "HEAD") => {

    // Validate the URL and resolve its public IP addresses
    const validated = await validateAuditUrl(targetUrl);

    const parsedUrl = new URL(validated.url);

    // Pin the request to an already validated IP address
    const address = validated.addresses[0];

    const transport = parsedUrl.protocol === "https:"
        ? https
        : http;

    return new Promise((resolve) => {

        let completed = false;

        const finish = (result) => {

            if (completed) return;

            completed = true;
            resolve(result);

        };

        const request = transport.request(
            parsedUrl,
            {
                method,

                headers: {
                    "User-Agent": "LaunchReadyQA/1.0",
                    "Accept": "*/*"
                },

                // Prevent DNS rebinding between validation and connection
               lookup: (hostname, options, callback) => {
    const family = net.isIP(address);

    if (!family) {
        return callback(
            new Error("Validated destination is not a valid IP address.")
        );
    }

    // Node.js expects an array when options.all is true.
    if (options && options.all) {
        return callback(null, [
            {
                address,
                family
            }
        ]);
    }

    // Standard lookup callback format.
    return callback(null, address, family);
}
            },

            (response) => {

                const result = {
                    statusCode: response.statusCode || null,
                    location: response.headers.location || null,
                    method
                };

                // Do not download the response body
                response.destroy();

                finish(result);

            }
        );

        request.setTimeout(REQUEST_TIMEOUT, () => {

            request.destroy(new Error("Request timed out."));

        });

        request.on("error", (error) => {

            finish({
                error: error.code || error.message,
                method
            });

        });

        request.end();

    });

};

// Classify the HTTP response
const classifyResponse = (result) => {

    if (result.blocked) return "blocked";

    if (result.error || !result.statusCode) {
        return "unreachable";
    }

    const status = result.statusCode;

    if (status >= 200 && status < 300) {
        return "working";
    }

    if (status >= 300 && status < 400) {
        return "redirected";
    }

    if ([401, 403, 429].includes(status)) {
        return "restricted";
    }

    if (status >= 400 && status < 500) {
        return "broken";
    }

    if (status >= 500) {
        return "server_error";
    }

    return "unknown";

};

// Run tasks with a controlled level of concurrency
const mapWithConcurrency = async (items, limit, worker) => {

    const results = new Array(items.length);

    let nextIndex = 0;

    const workers = Array.from(
        { length: Math.min(limit, items.length) },
        async () => {

            while (true) {

                const index = nextIndex++;

                if (index >= items.length) break;

                results[index] = await worker(items[index]);

            }

        }
    );

    await Promise.all(workers);

    return results;

};

// Analyse website functionality
const analyzeFunctionality = async (page) => {

    if (!page || page.isClosed()) {
        throw new Error("A valid browser page is required.");
    }

    // Extract links and image information from the page
    const pageData = await page.evaluate(() => {

        const links = Array.from(
            document.querySelectorAll("a[href]")
        ).map((link) => ({

            href: link.href,

            text: (
                link.innerText ||
                link.getAttribute("aria-label") ||
                ""
            ).trim().slice(0, 160)

        }));

        const images = Array.from(document.images).map((image) => ({

            src: image.currentSrc || image.src || "",

            complete: image.complete,

            naturalWidth: image.naturalWidth

        }));

        return {
            links,
            images
        };

    });

    // Normalize and deduplicate website links
    const currentPageUrl = new URL(page.url());

    currentPageUrl.hash = "";

    const uniqueLinks = new Map();

    let nonHttpLinks = 0;
    let samePageLinks = 0;
    let invalidLinks = 0;

    for (const link of pageData.links) {

        try {

            const target = new URL(link.href);

            // Ignore non-web protocols such as mailto and tel
            if (
                target.protocol !== "http:" &&
                target.protocol !== "https:"
            ) {

                nonHttpLinks++;
                continue;

            }

            // Ignore links pointing back to the current page
            target.hash = "";

            if (target.href === currentPageUrl.href) {

                samePageLinks++;
                continue;

            }

            const normalizedUrl = target.toString();

            if (!uniqueLinks.has(normalizedUrl)) {

                uniqueLinks.set(normalizedUrl, {

                    url: normalizedUrl,

                    text: link.text,

                    internal:
                        target.hostname === currentPageUrl.hostname

                });

            }

        } catch (error) {

            invalidLinks++;

        }

    }

    // Prioritise internal links
    const allUniqueLinks = Array.from(uniqueLinks.values())
        .sort((a, b) => Number(b.internal) - Number(a.internal));

    // Limit the number of links checked
    const linksToCheck = allUniqueLinks.slice(0, MAX_LINKS);

    const skippedLinks = Math.max(
        0,
        allUniqueLinks.length - linksToCheck.length
    );

    // Check each link
    const checkedLinks = await mapWithConcurrency(
        linksToCheck,
        MAX_CONCURRENT_REQUESTS,
        async (link) => {

            try {

                // Try HEAD first to avoid downloading page content
                let result = await checkUrl(link.url, "HEAD");

                // Some servers do not support HEAD
                if (
                    result.statusCode === 405 ||
                    result.statusCode === 501
                ) {

                    result = await checkUrl(link.url, "GET");

                }

                return {

                    ...link,

                    ...result,

                    status: classifyResponse(result)

                };

            } catch (error) {

                // Unsafe destinations are never requested
                return {

                    ...link,

                    status: "blocked",

                    error: error.message

                };

            }

        }
    );

    // Identify broken images
    const brokenImages = pageData.images.filter((image) => {

        return (
            image.src &&
            image.complete &&
            image.naturalWidth === 0
        );

    });

    // Images that have not finished loading
    const unverifiedImages = pageData.images.filter((image) => {

        return image.src && !image.complete;

    });

    // Group link results
    const workingLinks = checkedLinks.filter(
        (link) => link.status === "working"
    );

    const brokenLinks = checkedLinks.filter(
        (link) => link.status === "broken"
    );

    const redirectedLinks = checkedLinks.filter(
        (link) => link.status === "redirected"
    );

    const restrictedLinks = checkedLinks.filter(
        (link) => link.status === "restricted"
    );

    const serverErrors = checkedLinks.filter(
        (link) => link.status === "server_error"
    );

    const unreachableLinks = checkedLinks.filter(
        (link) => link.status === "unreachable"
    );

    const blockedLinks = checkedLinks.filter(
        (link) => link.status === "blocked"
    );

    // Generate functionality findings
    const findings = [];

    if (brokenLinks.length > 0) {

        findings.push({

            id: "broken-links",

            severity: "high",

            message: `${brokenLinks.length} broken link(s) detected.`,

            recommendation:
                "Update or remove links that return client errors.",

            details: brokenLinks.slice(0, 20)

        });

    }

    if (serverErrors.length > 0) {

        findings.push({

            id: "server-error-links",

            severity: "medium",

            message: `${serverErrors.length} link(s) returned server errors.`,

            recommendation:
                "Investigate the affected servers and retry the requests.",

            details: serverErrors.slice(0, 20)

        });

    }

    if (unreachableLinks.length > 0) {
    findings.push({
        id: "unreachable-links",
        severity: "low",
        message: `${unreachableLinks.length} link(s) could not be reached within the request timeout.`,
        recommendation: "Retry these links and check whether the destination server is temporarily unavailable or blocking automated requests. A timeout alone does not confirm that a link is broken.",
        details: unreachableLinks.slice(0, 20)
    });
}

    if (redirectedLinks.length > 0) {

        findings.push({

            id: "redirected-links",

            severity: "low",

            message: `${redirectedLinks.length} link(s) redirect to another destination.`,

            recommendation:
                "Review redirected links and consider updating them to their final destinations.",

            details: redirectedLinks.slice(0, 20)

        });

    }

    if (brokenImages.length > 0) {

        findings.push({

            id: "broken-images",

            severity: "medium",

            message: `${brokenImages.length} image(s) failed to load.`,

            recommendation:
                "Check the image URLs and ensure the resources are available.",

            details: brokenImages.slice(0, 20)

        });

    }

    // Return structured functionality results
    return {

        category: "functionality",

        pageUrl: page.url(),

        summary: {

            totalLinksFound: pageData.links.length,

            uniqueHttpLinks: allUniqueLinks.length,

            checkedLinks: checkedLinks.length,

            workingLinks: workingLinks.length,

            brokenLinks: brokenLinks.length,

            redirectedLinks: redirectedLinks.length,

            restrictedLinks: restrictedLinks.length,

            serverErrors: serverErrors.length,

            unreachableLinks: unreachableLinks.length,

            blockedLinks: blockedLinks.length,

            skippedLinks,

            samePageLinks,

            nonHttpLinks,

            invalidLinks,

            totalImages: pageData.images.length,

            brokenImages: brokenImages.length,

            unverifiedImages: unverifiedImages.length

        },

        links: checkedLinks,

        findings,

        measuredAt: new Date().toISOString()

    };

};

module.exports = {
    analyzeFunctionality
};