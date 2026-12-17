"use strict";

// Check whether a security header exists and contains a value
const hasHeader = (headers, name) => {
    return Boolean(
        headers[name.toLowerCase()] &&
        headers[name.toLowerCase()].trim()
    );
};

// Inspect the page for insecure HTTP resources
const inspectMixedContent = async (page) => {
    return page.evaluate(() => {
        if (window.location.protocol !== "https:") {
            return {
                checked: false,
                resources: []
            };
        }

        const insecureResources = new Map();

        const addResource = (value, element = "unknown") => {
            if (!value) return;

            try {
                const resourceUrl = new URL(value, document.baseURI);

                if (resourceUrl.protocol === "http:") {
                    insecureResources.set(resourceUrl.href, {
                        url: resourceUrl.href,
                        element
                    });
                }
            } catch {
                // Ignore invalid resource URLs
            }
        };

        // Inspect resources reported by the browser
        performance.getEntriesByType("resource").forEach((resource) => {
            addResource(resource.name, resource.initiatorType);
        });

        // Inspect resource URLs declared in HTML
        const resourceSelectors = [
            ["img[src]", "img"],
            ["script[src]", "script"],
            ["iframe[src]", "iframe"],
            ["source[src]", "source"],
            ["video[src]", "video"],
            ["video[poster]", "video poster"],
            ["audio[src]", "audio"],
            ["track[src]", "track"],
            ["object[data]", "object"],
            ["embed[src]", "embed"],
            ['link[rel~="stylesheet"][href]', "stylesheet"],
            ['link[rel~="preload"][href]', "preload"],
            ['link[rel~="modulepreload"][href]', "modulepreload"]
        ];

        for (const [selector, elementType] of resourceSelectors) {
            document.querySelectorAll(selector).forEach((element) => {
                const attribute =
                    selector.includes("data]") ? "data" :
                    selector.includes("href") ? "href" :
                    selector.includes("poster") ? "poster" : "src";

                addResource(
                    element.getAttribute(attribute),
                    elementType
                );
            });
        }

        // Inspect inline CSS for insecure HTTP resources
        document.querySelectorAll("[style]").forEach((element) => {
            const style = element.getAttribute("style") || "";

            const matches = style.matchAll(
                /url\(\s*['"]?(http:\/\/[^'")\s]+)['"]?\s*\)/gi
            );

            for (const match of matches) {
                addResource(match[1], "inline CSS");
            }
        });

        return {
            checked: true,
            resources: Array.from(insecureResources.values())
        };
    });
};

// Main security assessment
const analyzeSecurity = async (page, response) => {
    if (!page || page.isClosed()) {
        throw new Error("A valid browser page is required.");
    }

    const pageUrl = page.url();
    const isHttps = pageUrl.startsWith("https://");

    // Retrieve actual HTTP response headers
    let headers = {};

    if (response) {
        if (typeof response.allHeaders === "function") {
            headers = await response.allHeaders();
        } else if (typeof response.headers === "function") {
            headers = response.headers();
        }
    }

    // Inspect mixed content
    const mixedContent = await inspectMixedContent(page);

    const findings = [];

    // HTTPS check
    if (!isHttps) {
        findings.push({
            id: "https-not-enabled",
            severity: "high",
            message: "The website is not using HTTPS.",
            recommendation:
                "Configure a valid TLS certificate and redirect HTTP traffic to HTTPS.",
            details: { pageUrl }
        });
    }

    // HSTS check
    const hstsPresent = hasHeader(
        headers,
        "strict-transport-security"
    );

    if (isHttps && !hstsPresent) {
        findings.push({
            id: "missing-hsts",
            severity: "medium",
            message: "The Strict-Transport-Security header is missing.",
            recommendation:
                "Configure Strict-Transport-Security with an appropriate max-age value.",
            details: null
        });
    }

    // Content Security Policy check
    const cspPresent = hasHeader(
        headers,
        "content-security-policy"
    );

    if (!cspPresent) {
        findings.push({
            id: "missing-csp",
            severity: "medium",
            message: "The Content-Security-Policy header is missing.",
            recommendation:
                "Configure a Content Security Policy to restrict the sources from which the browser can load content.",
            details: null
        });
    }

    // X-Content-Type-Options check
    const contentTypeOptions = (
        headers["x-content-type-options"] || ""
    ).trim();

    const contentTypeOptionsPresent = Boolean(contentTypeOptions);

    const contentTypeOptionsValid =
        contentTypeOptions.toLowerCase() === "nosniff";

    if (!contentTypeOptionsPresent) {
        findings.push({
            id: "missing-content-type-options",
            severity: "medium",
            message: "The X-Content-Type-Options header is missing.",
            recommendation:
                'Set X-Content-Type-Options to "nosniff".',
            details: null
        });
    } else if (!contentTypeOptionsValid) {
        findings.push({
            id: "invalid-content-type-options",
            severity: "medium",
            message:
                "The X-Content-Type-Options header is incorrectly configured or duplicated.",
            recommendation:
                'Configure exactly one X-Content-Type-Options header with the value "nosniff".',
            details: {
                currentValue: contentTypeOptions
            }
        });
    }

    // Referrer Policy check
    const referrerPolicyPresent = hasHeader(
        headers,
        "referrer-policy"
    );

    if (!referrerPolicyPresent) {
        findings.push({
            id: "missing-referrer-policy",
            severity: "low",
            message: "The Referrer-Policy header is missing.",
            recommendation:
                "Configure a Referrer-Policy such as strict-origin-when-cross-origin.",
            details: null
        });
    }

    // Permissions Policy check
    const permissionsPolicyPresent = hasHeader(
        headers,
        "permissions-policy"
    );

    if (!permissionsPolicyPresent) {
        findings.push({
            id: "missing-permissions-policy",
            severity: "low",
            message: "The Permissions-Policy header is missing.",
            recommendation:
                "Configure Permissions-Policy to control access to browser features such as camera, microphone and geolocation.",
            details: null
        });
    }

    // Clickjacking protection
    const xFrameOptions = (
        headers["x-frame-options"] || ""
    ).trim().toLowerCase();

    const csp = headers["content-security-policy"] || "";

    const frameAncestorsPresent =
        /(?:^|;)\s*frame-ancestors\s+[^;]+/i.test(csp);

    const frameProtectionPresent =
        frameAncestorsPresent ||
        ["deny", "sameorigin"].includes(xFrameOptions);

    if (!frameProtectionPresent) {
        findings.push({
            id: "missing-frame-protection",
            severity: "medium",
            message:
                "No effective clickjacking protection was detected.",
            recommendation:
                "Configure X-Frame-Options or the Content-Security-Policy frame-ancestors directive.",
            details: null
        });
    }

    // Mixed content check
    if (mixedContent.resources.length > 0) {
        findings.push({
            id: "mixed-content",
            severity: "high",
            message:
                `${mixedContent.resources.length} insecure HTTP resource(s) were detected.`,
            recommendation:
                "Load all page resources over HTTPS.",
            details: mixedContent.resources
        });
    }

    // Track security header presence
    const headerPresence = {
        strictTransportSecurity: hstsPresent,
        contentSecurityPolicy: cspPresent,
        xContentTypeOptions: contentTypeOptionsPresent,
        referrerPolicy: referrerPolicyPresent,
        permissionsPolicy: permissionsPolicyPresent,
        clickjackingProtection: frameProtectionPresent
    };

    // Track whether security checks pass
    const securityHeaders = {
        strictTransportSecurity: isHttps ? hstsPresent : null,
        contentSecurityPolicy: cspPresent,
        xContentTypeOptions: contentTypeOptionsValid,
        referrerPolicy: referrerPolicyPresent,
        permissionsPolicy: permissionsPolicyPresent,
        clickjackingProtection: frameProtectionPresent
    };

    const totalHeaders = Object.keys(headerPresence).length;

    const presentHeaders = Object.values(
        headerPresence
    ).filter(Boolean).length;

    const missingHeaders = totalHeaders - presentHeaders;

    const invalidHeaders =
        contentTypeOptionsPresent && !contentTypeOptionsValid ? 1 : 0;

    return {
        category: "security",
        pageUrl,

        summary: {
            isHttps,
            mixedContentChecked: mixedContent.checked,
            mixedContentCount: mixedContent.resources.length,
            totalSecurityHeadersChecked: totalHeaders,
            presentSecurityHeaders: presentHeaders,
            missingSecurityHeaders: missingHeaders,
            invalidSecurityHeaders: invalidHeaders,
            totalFindings: findings.length
        },

        securityHeaders,

        metrics: {
            responseStatus: response ? response.status() : null,
            strictTransportSecurity:
                headers["strict-transport-security"] || null,
            contentSecurityPolicyPresent: cspPresent,
            xContentTypeOptions:
                headers["x-content-type-options"] || null,
            referrerPolicy:
                headers["referrer-policy"] || null,
            permissionsPolicy:
                headers["permissions-policy"] || null,
            xFrameOptions:
                headers["x-frame-options"] || null
        },

        findings,
        measuredAt: new Date().toISOString()
    };
};

module.exports = {
    analyzeSecurity
};