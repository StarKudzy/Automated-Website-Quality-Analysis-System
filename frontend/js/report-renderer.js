"use strict";

(() => {

    const CATEGORIES = [
        {
            key: "performance",
            label: "Performance",
            icon: "gauge",
            description: "Loading speed, browser rendering and network performance."
        },
        {
            key: "accessibility",
            label: "Accessibility",
            icon: "accessibility",
            description: "Accessibility rules and barriers detected by Axe-core."
        },
        {
            key: "seo",
            label: "SEO",
            icon: "search",
            description: "Search metadata, indexing signals and page structure."
        },
        {
            key: "functionality",
            label: "Functionality",
            icon: "link",
            description: "Links, redirects and resource availability."
        },
        {
            key: "responsiveness",
            label: "Responsiveness",
            icon: "monitor-smartphone",
            description: "Layout behaviour across different viewport sizes."
        },
        {
            key: "security",
            label: "Security",
            icon: "shield-check",
            description: "HTTPS, mixed content and browser security configuration."
        }
    ];


    // =========================================
    // METRIC DEFINITIONS
    // Only metrics actually returned by the
    // assessment engine will be displayed.
    // =========================================

    const METRIC_GROUPS = {

        performance: [
            {
                title: "Core Web Vitals and Rendering",
                checks: [
                    ["Largest Contentful Paint", ["lcp"], "Measures how long the largest visible content element takes to render."],
                    ["First Contentful Paint", ["fcp"], "Measures when the browser first renders content."],
                    ["Cumulative Layout Shift", ["cls"], "Measures unexpected visual layout movement."],
                  [
    "Long-task Blocking Estimate",
    ["tbt"],
    "An estimate based on observed long browser tasks. This is not an exact Lighthouse Total Blocking Time measurement."
]
                ]
            },
            {
                title: "Server and Network",
                checks: [
                    ["Time to First Byte", ["ttfb"], "Measures the time before the browser receives the first response byte."],
                    ["DNS Resolution", ["dns"], "Measures the time required to resolve the domain name."],
                    ["TCP Connection", ["tcp"], "Measures the time required to establish a TCP connection."],
                    ["TLS Handshake", ["tls"], "Measures the time required to establish a secure connection."]
                ]
            },
            {
                title: "Page Loading",
                checks: [
                    ["DOM Content Loaded", ["domContentLoaded"], "Measures when the initial HTML document has been parsed."],
                    ["Page Load Time", ["pageLoadTime"], "Records the browser's page load timing."],
                    ["Resource Count", ["resourceCount"], "Counts resources recorded during the assessment."]
                ]
            }
        ],

        accessibility: [
            {
                title: "Automated Accessibility Results",
                checks: [
                    ["Rules Passed", ["summary.totalPassedRules"], "Number of accessibility rules that passed automated testing."],
                    ["Violations", ["summary.totalViolations"], "Number of accessibility rule violations detected."],
                    ["Incomplete Checks", ["summary.incompleteRules"], "Checks requiring additional manual review."],
                    ["Inapplicable Rules", ["summary.inapplicableRules"], "Rules that did not apply to the assessed page."]
                ]
            }
        ],

        seo: [
            {
                title: "Search Appearance",
                checks: [
                    ["Page Title", ["pageTitle"], "The title element used to describe the page."],
                    ["Title Length", ["titleLength"], "The number of characters in the page title."],
                    ["Meta Description", ["metaDescription"], "The page's search description metadata."],
                    ["Description Length", ["metaDescriptionLength"], "The number of characters in the meta description."],
                    ["Indexable Status", ["indexable"], "Indicates whether the detected robots metadata allows indexing."],
                    ["Canonical URL", ["canonical"], "The canonical URL declared by the page."]
                ]
            },
            {
                title: "Page Structure",
                checks: [
                    ["HTML Language", ["language"], "The language declared in the HTML document."],
                    ["Heading Count", ["headingCount"], "The number of headings detected on the page."],
                    ["H1 Count", ["h1Count"], "The number of first-level headings detected."],
                    ["Images Without Alt", ["imagesWithoutAlt"], "Images missing an alternative-text attribute."],
                    ["Links Without Accessible Names", ["linksWithoutAccessibleNames"], "Links that lack a detectable accessible name."]
                ]
            },
            {
                title: "Social Sharing Metadata",
                checks: [
                    ["Open Graph Title", ["openGraph.title"], "The title used by supported social sharing platforms."],
                    ["Open Graph Description", ["openGraph.description"], "The social sharing description."],
                    ["Open Graph Image", ["openGraph.image"], "The image declared for social sharing."],
                    ["Twitter Card", ["twitter.card"], "The declared Twitter card type."]
                ]
            }
        ],

        functionality: [
            {
                title: "Link Health",
                checks: [
                    ["Total Links", ["totalLinks"], "Number of links discovered during the assessment."],
                    ["Unique Links", ["uniqueLinks"], "Number of unique destinations checked."],
                    ["Working Links", ["workingLinks"], "Links that returned a successful response."],
                    ["Redirected Links", ["redirectedLinks"], "Links that returned a redirect response."],
                    ["Broken Links", ["brokenLinks"], "Links that returned a confirmed client error."],
                    ["Unreachable Links", ["unreachableLinks"], "Links that could not be reached during testing."],
                    ["Restricted Links", ["restrictedLinks"], "Links that returned restricted or rate-limited responses."],
                    ["Server Error Links", ["serverErrorLinks"], "Links that returned a server error."]
                ]
            },
            {
                title: "Media Resources",
                checks: [
                    ["Images Checked", ["imagesChecked"], "Number of image resources checked."],
                    ["Broken Images", ["brokenImages"], "Images that failed to load."]
                ]
            }
        ],

        responsiveness: [
            {
                title: "Viewport Configuration",
                checks: [
                    ["Viewports Tested", ["totalViewportsTested"], "Number of viewport sizes tested."],
                    ["Viewport Meta Tag", ["viewportMetaPresent"], "Whether the page declares a viewport meta tag."]
                ]
            },
            {
                title: "Device Layouts",
                checks: [
                    ["Mobile Horizontal Overflow", ["mobileHorizontalOverflow"], "Whether horizontal overflow was detected at the mobile viewport."],
                    ["Tablet Horizontal Overflow", ["tabletHorizontalOverflow"], "Whether horizontal overflow was detected at the tablet viewport."],
                    ["Desktop Horizontal Overflow", ["desktopHorizontalOverflow"], "Whether horizontal overflow was detected at the desktop viewport."],
                    ["Elements Outside Viewport", ["totalOutOfViewportElements"], "Number of elements detected outside the viewport."]
                ]
            }
        ],

        security: [
            {
                title: "Connection Security",
                checks: [
                    ["HTTPS Connection", ["summary.isHttps"], "Whether the audited page uses HTTPS."],
                    ["Mixed Content Checked", ["summary.mixedContentChecked"], "Whether mixed-content inspection was performed."],
                    ["Mixed Content Found", ["summary.mixedContentCount"], "Number of insecure resources detected on the page."],
                    ["HTTP Response Status", ["metrics.responseStatus"], "HTTP response status returned by the audited page."]
                ]
            }
        ]

    };


    // =========================================
    // HELPERS
    // =========================================

    function element(tag, className, text) {

        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined && text !== null) {
            node.textContent = String(text);
        }

        return node;
    }


    function getCategoryData(audit, key) {
        return audit.categories?.[key] || {};
    }


    function getCategoryScore(audit, key) {

        return audit.scoring?.categoryScores?.[key]?.score
            ?? getCategoryData(audit, key).score
            ?? null;
    }


    function getFindings(categoryData) {

        if (
            Array.isArray(categoryData.findings) &&
            categoryData.findings.length
        ) {
            return categoryData.findings;
        }

        if (Array.isArray(categoryData.violations)) {

            return categoryData.violations.map((violation) => ({
                ...violation,
                message: violation.description || violation.help,
                severity: violation.impact || "medium",
                recommendation: violation.help
            }));

        }

        return [];
    }


    function getValue(data, path) {

        const sources = [
            data.metrics || {},
            data.summary || {},
            data,
            data.metrics?.openGraph || {},
            data.metrics?.twitter || {},
            data.openGraph || {},
            data.twitter || {}
        ];

        for (const source of sources) {

            let value = source;

            for (const part of path.split(".")) {
                value = value?.[part];
            }

            if (value !== undefined && value !== null) {
                return value;
            }

        }

        return undefined;
    }


    function formatValue(value) {

        if (typeof value === "boolean") {
            return value ? "Yes" : "No";
        }

        if (value === null || value === undefined) {
            return "Not available";
        }

        if (typeof value === "number") {
            return Number.isInteger(value)
                ? String(value)
                : value.toFixed(2);
        }

        if (typeof value === "object") {
            return JSON.stringify(value);
        }

        return String(value);
    }


    function scoreLabel(score) {

        if (score === null || score === undefined) {
            return "Score unavailable";
        }

        if (score >= 90) return "Excellent";
        if (score >= 75) return "Good";
        if (score >= 50) return "Needs improvement";

        return "Critical improvements needed";
    }


    function normalizeSeverity(severity) {

        const value = String(severity || "low").toLowerCase();

        if (value === "critical") return "critical";

        if (value === "high" || value === "serious") {
            return "high";
        }

        if (value === "medium" || value === "moderate") {
            return "medium";
        }

        return "low";
    }


    function formatDate(value) {

        if (!value) return "Not available";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Not available";
        }

        return date.toLocaleString();
    }


    // =========================================
    // CHECK STATUS
    // =========================================

   function getMetricStatus(category, key, value) {

    const name = String(key).toLowerCase();

    // Performance thresholds
    if (category === "performance" && typeof value === "number") {

        if (name === "lcp") {
            return value <= 2500 ? "passed" : "attention";
        }

        if (name === "fcp") {
            return value <= 1800 ? "passed" : "attention";
        }

        if (name === "cls") {
            return value <= 0.1 ? "passed" : "attention";
        }

        if (name === "ttfb") {
            return value <= 800 ? "passed" : "attention";
        }
    }

    // Inspection completed, but this is not a pass/fail result.
    if (name.includes("mixedcontentchecked")) {
        return value === true ? "measured" : "review";
    }

    // Indexing may intentionally be disabled.
    if (name === "indexable") {
        return value === true ? "measured" : "review";
    }

    // HTTPS
    if (name.includes("ishttps")) {
        return value === true ? "passed" : "attention";
    }

    // Responsiveness
    if (name.includes("overflow") && typeof value === "boolean") {
        return value ? "attention" : "passed";
    }

    if (name.includes("viewportmetapresent")) {
        return value === true ? "passed" : "attention";
    }

    // Mixed content
    if (name.includes("mixedcontentcount")) {
        return Number(value) === 0 ? "passed" : "attention";
    }

    // Functionality
    if (
        name.includes("brokenlinks") ||
        name.includes("brokenimages") ||
        name.includes("servererrorlinks")
    ) {
        return Number(value) === 0 ? "passed" : "attention";
    }

    if (name.includes("totaloutofviewportelements")) {
        return Number(value) === 0 ? "passed" : "attention";
    }

    // Do not automatically classify unknown measurements.
    return "measured";
}


    function statusLabel(status) {

        const labels = {
            passed: "Passed",
            attention: "Needs attention",
            measured: "Measured",
            review: "Review required",
            unavailable: "Not available"
        };

        return labels[status] || "Measured";
    }


    // =========================================
    // FINDING EXPLANATIONS
    // =========================================

    function explainFinding(finding, category) {

    const id = String(finding.id || "").toLowerCase();

    const text = [
        id,
        finding.message || "",
        finding.description || "",
        finding.help || ""
    ].join(" ").toLowerCase();


    // =====================================
    // SEO
    // =====================================

    if (category === "seo") {

        if (text.includes("noindex")) {
            return "The page contains a directive asking search engines not to index it. If this directive is intentional, this may be expected. Otherwise, the page may not appear in search results.";
        }

        if (text.includes("description")) {
            return "The meta description helps describe the page in search results. When it is missing or incomplete, search engines may generate their own snippets.";
        }

        if (text.includes("title")) {
            return "The page title helps users and search engines understand the page's subject. An unclear or excessively short or long title may be less useful in browser tabs and search result listings.";
        }

        if (text.includes("canonical")) {
            return "Canonical metadata communicates the preferred URL for a page. Without a valid canonical declaration, search engines may select a different URL as the representative version.";
        }

        if (text.includes("heading") || text.includes("h1")) {
            return "Headings communicate the structure and hierarchy of page content. An unclear heading structure can make information harder to navigate and understand.";
        }

        if (text.includes("alt")) {
            return "Alternative text provides a text equivalent for meaningful images. Without it, visitors using screen readers may miss information conveyed by those images.";
        }

        if (
            text.includes("open-graph") ||
            text.includes("og-") ||
            text.includes("twitter")
        ) {
            return "Social metadata helps platforms generate link previews when the page is shared. Missing information can result in incomplete or less informative previews.";
        }

        if (text.includes("language") || text.includes("lang")) {
            return "The document language helps assistive technologies select appropriate pronunciation and language rules when reading the page.";
        }

        if (text.includes("viewport")) {
            return "The viewport declaration helps browsers display the page at an appropriate width on mobile devices.";
        }

    }


    // =====================================
    // FUNCTIONALITY
    // =====================================

    if (category === "functionality") {

        if (text.includes("unreachable")) {
            return "The destination did not respond within the assessment timeout. This is inconclusive: the destination may be temporarily unavailable or may restrict automated requests. It should be checked manually before being classified as broken.";
        }

        if (text.includes("redirect")) {
            return "The destination redirects to another URL. Redirects can be intentional, but incorrect redirect targets or unnecessary redirect chains can affect navigation.";
        }

        if (text.includes("server-error")) {
            return "The destination returned a server-side error. This may indicate a temporary or persistent problem on the destination server.";
        }

        if (text.includes("broken-image") || text.includes("broken image")) {
            return "An image resource failed to load during the assessment. Visitors may see missing images or incomplete visual content.";
        }

        if (text.includes("broken") || text.includes("4xx")) {
            return "A link or resource returned an unsuccessful response. Visitors following that link may be unable to reach the intended content.";
        }

        if (text.includes("restricted") || text.includes("blocked")) {
            return "The destination restricted or blocked the automated request. This does not necessarily mean ordinary visitors are unable to access it.";
        }

    }


    // =====================================
    // RESPONSIVENESS
    // =====================================

    if (category === "responsiveness") {

        if (text.includes("overflow")) {
            return "Content extends beyond the available viewport width. On smaller screens, this can force horizontal scrolling or make information difficult to access.";
        }

        if (text.includes("viewport")) {
            return "The page may not be adapting correctly to the tested screen dimensions. This can affect readability and usability on mobile devices.";
        }

        return "An element was detected outside the expected visible area at a tested viewport size. Review its layout and positioning at that screen size.";
    }


    // =====================================
    // SECURITY
    // =====================================

    if (category === "security") {

        if (text.includes("mixed-content")) {
            return "The HTTPS page loads one or more resources over an insecure connection. This can expose those resources to interception or modification.";
        }

        if (text.includes("https")) {
            return "The website is not using a secure HTTPS connection. HTTPS protects data exchanged between the browser and the website.";
        }

        if (
            text.includes("strict-transport") ||
            text.includes("hsts")
        ) {
            return "HTTP Strict Transport Security (HSTS) tells supporting browsers to use HTTPS for future connections to the domain.";
        }

        if (text.includes("content-security-policy")) {
            return "Content Security Policy (CSP) allows a website to restrict the sources from which certain resources can load. A suitable policy can help reduce some cross-site scripting risks.";
        }

        if (text.includes("content-type-options")) {
            return "X-Content-Type-Options helps prevent browsers from interpreting a resource as a different content type from the one declared by the server.";
        }

        if (text.includes("referrer-policy")) {
            return "Referrer-Policy controls how much referrer information browsers send when visitors navigate to other pages.";
        }

        if (text.includes("permissions-policy")) {
            return "Permissions-Policy lets a website control access to browser features such as camera, microphone and geolocation.";
        }

        if (
            text.includes("clickjacking") ||
            text.includes("frame")
        ) {
            return "Frame protection helps prevent other websites from embedding the page in a way that could deceive visitors into interacting with unintended content.";
        }

        if (text.includes("header") || text.includes("policy")) {
            return "The reported security header is missing or incorrectly configured. Security headers communicate additional protection instructions to supporting browsers.";
        }

    }


    // =====================================
    // ACCESSIBILITY
    // =====================================

    if (category === "accessibility") {

        if (text.includes("color-contrast")) {
            return "Insufficient contrast can make text difficult to distinguish from its background, particularly for people with low vision or colour-vision deficiencies.";
        }

        if (text.includes("html-has-lang")) {
            return "Without a declared document language, screen readers may use incorrect pronunciation rules when reading the page.";
        }

        if (text.includes("link-in-text-block")) {
            return "Links should be distinguishable from surrounding text without relying on colour alone. This helps visitors identify interactive content.";
        }

        if (text.includes("target-size")) {
            return "Small or closely spaced interactive targets can be difficult to select, particularly for visitors using touchscreens or alternative input methods.";
        }

        if (text.includes("aria-hidden-focus")) {
            return "Keyboard-focusable elements should not be hidden from assistive technologies. Otherwise, keyboard users and screen-reader users may receive inconsistent information.";
        }

        if (text.includes("image-alt")) {
            return "Images that communicate meaningful information need appropriate alternative text so visitors using screen readers can understand their purpose.";
        }

        if (text.includes("label")) {
            return "Form controls need accessible labels so users can understand what information each field requires.";
        }

        if (text.includes("button-name") || text.includes("link-name")) {
            return "Interactive controls need accessible names so assistive technologies can communicate their purpose to users.";
        }

        if (text.includes("heading")) {
            return "A logical heading structure helps visitors navigate content and understand how different sections relate to each other.";
        }

        return finding.description ||
            finding.help ||
            "The automated accessibility check identified a potential barrier. Review the affected elements and the associated WCAG guidance.";
    }


    // =====================================
    // PERFORMANCE
    // =====================================

    if (category === "performance") {

        if (text.includes("lcp")) {
            return "Largest Contentful Paint measures when the largest visible content element is rendered. A high value can make the page appear slow to load.";
        }

        if (text.includes("fcp")) {
            return "First Contentful Paint measures when the browser first displays content. A high value can make visitors wait longer before seeing a visual response.";
        }

        if (text.includes("cls")) {
            return "Cumulative Layout Shift measures unexpected movement of visible content. High layout shifts can cause visitors to lose their place or interact with the wrong element.";
        }

        if (text.includes("tbt")) {
            return "Total Blocking Time estimates delays caused by long browser tasks. High blocking time can make the page feel slow to respond to user interactions.";
        }

        if (text.includes("ttfb")) {
            return "Time to First Byte measures how long the browser waits for the first response byte. A high value can indicate server response or network delays.";
        }

        return finding.description ||
            "The browser performance assessment identified a measurement outside its configured threshold.";
    }


    return finding.description ||
        "The assessment identified an issue that should be reviewed.";
}


    function explainImpact(category) {

        const impacts = {
            performance: "Slow loading or rendering can make a website feel unresponsive and may negatively affect the user experience.",
            accessibility: "Accessibility barriers can prevent people using assistive technologies or alternative input methods from accessing content.",
            seo: "Missing or incomplete search metadata can affect how search engines interpret and present a page.",
            functionality: "Broken or unavailable resources can interrupt navigation and prevent users from reaching expected content.",
            responsiveness: "Layout problems can make content difficult to read or interact with on smaller screens.",
            security: "Weak security configuration can reduce the browser protections available to visitors."
        };

        return impacts[category] || "Review this issue to understand its potential effect on the website.";
    }


    // =========================================
    // EVIDENCE RENDERING
    // =========================================

    function renderEvidence(container, finding) {

    const details = finding.details;

    const evidence = element("div", "report-evidence");

    evidence.appendChild(
        element("h5", "", "Evidence collected")
    );


    function addRow(label, value) {

        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return;
        }

        const row = element("p", "report-evidence-text");

        row.textContent = `${label}: ${formatValue(value)}`;

        evidence.appendChild(row);
    }


    // =====================================
    // AFFECTED ELEMENT COUNT
    // =====================================

    if (finding.affectedNodeCount !== undefined) {

        addRow(
            "Affected elements",
            finding.affectedNodeCount
        );

    }


    // =====================================
    // FUNCTIONALITY LINK EVIDENCE
    // =====================================

    if (Array.isArray(details)) {

        addRow(
            "Destinations recorded",
            details.length
        );


        details.slice(0, 5).forEach((item, index) => {

            const box = element("div", "report-evidence-node");

            box.appendChild(
                element(
                    "strong",
                    "",
                    item.text || `Destination ${index + 1}`
                )
            );


            if (item.url) {

                try {

                    const safeUrl = new URL(item.url);

                    if (["http:", "https:"].includes(safeUrl.protocol)) {

                        const link = element(
                            "a",
                            "report-guidance-link",
                            item.url
                        );

                        link.href = safeUrl.href;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";

                        box.appendChild(link);

                    } else {

                        addRow("URL", item.url);

                    }

                } catch {

                    const urlText = element(
                        "p",
                        "report-evidence-text",
                        `URL: ${item.url}`
                    );

                    box.appendChild(urlText);

                }

            }


            if (item.status) {
                box.appendChild(
                    element("p", "report-evidence-text", `Result: ${item.status}`)
                );
            }

            if (item.method) {
                box.appendChild(
                    element("p", "report-evidence-text", `Request method: ${item.method}`)
                );
            }

            if (item.error) {
                box.appendChild(
                    element("p", "report-evidence-text", `Request detail: ${item.error}`)
                );
            }

            if (typeof item.internal === "boolean") {
                box.appendChild(
                    element(
                        "p",
                        "report-evidence-text",
                        item.internal ? "Internal destination" : "External destination"
                    )
                );
            }

            evidence.appendChild(box);

        });


        if (details.length > 5) {

            addRow(
                "Additional destinations",
                `${details.length - 5} more`
            );

        }

    }


    // =====================================
    // AXE-CORE ELEMENT EVIDENCE
    // =====================================

    else if (details && typeof details === "object") {

        const nodes = Array.isArray(details.nodes)
            ? details.nodes
            : [];


        nodes.slice(0, 5).forEach((node, index) => {

            const nodeBox = element(
                "div",
                "report-evidence-node"
            );

            nodeBox.appendChild(
                element(
                    "strong",
                    "",
                    `Affected element ${index + 1}`
                )
            );


            if (Array.isArray(node.target)) {

                nodeBox.appendChild(
                    element(
                        "p",
                        "report-evidence-text",
                        `Selector: ${node.target.join(", ")}`
                    )
                );

            }


            if (node.html) {

                const code = element(
                    "pre",
                    "report-code-evidence"
                );

                code.textContent = node.html;

                nodeBox.appendChild(code);

            }


            if (node.failureSummary) {

                nodeBox.appendChild(
                    element(
                        "p",
                        "report-evidence-text",
                        node.failureSummary
                    )
                );

            }

            evidence.appendChild(nodeBox);

        });


        if (Array.isArray(details.tags) && details.tags.length) {

            addRow(
                "Accessibility rule tags",
                details.tags.join(", ")
            );

        }


        const ignoredKeys = [
            "nodes",
            "helpUrl",
            "tags"
        ];


        Object.entries(details).forEach(([key, value]) => {

            if (
                ignoredKeys.includes(key) ||
                value === null ||
                value === undefined
            ) {
                return;
            }


            const label = key.replace(
                /([A-Z])/g,
                " $1"
            ).replace(/^./, character => character.toUpperCase());


            addRow(
                label,
                typeof value === "object"
                    ? JSON.stringify(value)
                    : value
            );

        });

    }


    // =====================================
    // FINDING IDENTIFIER
    // =====================================

    if (finding.id) {

        addRow(
            "Assessment check ID",
            finding.id
        );

    }


    if (evidence.children.length > 1) {
        container.appendChild(evidence);
    }

}


    // =========================================
    // INDIVIDUAL FINDING CARD
    // =========================================

    function createFindingDetails(finding, categoryKey) {

        const severity = normalizeSeverity(
            finding.severity || finding.impact
        );

        const details = element("details", "report-check report-finding");

        const summary = element("summary", "report-check-summary");

        const main = element("div", "report-check-main");

        main.appendChild(
            element(
                "span",
                "report-check-title",
                finding.message ||
                finding.description ||
                finding.help ||
                finding.id ||
                "Issue detected"
            )
        );

        main.appendChild(
            element(
                "span",
                "report-check-subtitle",
                `Priority: ${severity}`
            )
        );


        const badge = element(
            "span",
            `report-status-badge ${severity}`,
            severity
        );


        summary.append(main, badge);
        details.appendChild(summary);


        const body = element("div", "report-check-body");


        body.appendChild(
            element("h5", "", "What was detected?")
        );

        body.appendChild(
            element(
                "p",
                "",
                finding.description ||
                finding.message ||
                finding.help ||
                "The assessment identified an issue."
            )
        );


        body.appendChild(
            element("h5", "", "Why does it matter?")
        );

 body.appendChild(
    element(
        "p",
        "report-check-explanation",
        explainFinding(finding, categoryKey)
    )
);

        body.appendChild(
            element("h5", "", "Recommended action")
        );

        body.appendChild(
            element(
                "p",
                "",
                finding.recommendation ||
                finding.help ||
                "Review the affected element and correct the reported issue."
            )
        );


        renderEvidence(body, finding);


        const scoreImpact =
            finding.scoreImpact ??
            finding.pointsDeducted ??
            finding.deduction ??
            null;


        const scoreText = scoreImpact !== null
            ? `${scoreImpact} points`
            : "Not provided by the scoring engine";


        body.appendChild(
            element(
                "p",
                "report-score-impact",
                `Score impact: ${scoreText}`
            )
        );


        const helpUrl =
            finding.details?.helpUrl ||
            finding.helpUrl;


        if (helpUrl) {

            try {

                const safeUrl = new URL(helpUrl);

                if (["https:", "http:"].includes(safeUrl.protocol)) {

                    const link = element(
                        "a",
                        "report-guidance-link",
                        "View technical guidance"
                    );

                    link.href = safeUrl.href;
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";

                    body.appendChild(link);

                }

            } catch {
                // Invalid external guidance URL is not rendered.
            }

        }


        details.appendChild(body);

        return details;
    }


    // =========================================
    // METRIC CHECK CARD
    // =========================================

    function createMetricCheck(category, check) {

        const [label, paths, explanation] = check;

        let value;

        let matchedPath;


        for (const path of paths) {

            value = getValue(
                getCategoryData(window.currentLaunchReadyAudit || {}, category),
                path
            );

            if (value !== undefined) {
                matchedPath = path;
                break;
            }

        }


        if (value === undefined) {
            return null;
        }


        const status = getMetricStatus(
            category,
            matchedPath,
            value
        );


        const details = element("details", "report-check");

        const summary = element("summary", "report-check-summary");

        const main = element("div", "report-check-main");

        main.appendChild(
            element("span", "report-check-title", label)
        );

        main.appendChild(
            element("span", "report-check-subtitle", explanation)
        );


        const right = element("div", "report-check-result");

        right.appendChild(
            element("strong", "report-metric-value", formatValue(value))
        );

        right.appendChild(
            element(
                "span",
                `report-status-badge ${status}`,
                statusLabel(status)
            )
        );


        summary.append(main, right);
        details.appendChild(summary);


        const body = element("div", "report-check-body");

        body.appendChild(
            element("h5", "", "What does this check measure?")
        );

        body.appendChild(
            element("p", "", explanation)
        );


        body.appendChild(
            element("h5", "", "Recorded evidence")
        );

        body.appendChild(
            element("p", "report-evidence-text", formatValue(value))
        );


        if (status === "measured") {

            body.appendChild(
                element(
                    "p",
                    "report-check-explanation",
                    "This value was recorded by the assessment. No pass or fail status is assigned because this check does not have a configured pass threshold in the report."
                )
            );

        }


        details.appendChild(body);

        return {
            element: details,
            status,
            label,
            value
        };
    }


    // =========================================
    // CATEGORY GROUPS
    // =========================================

    function buildCategoryGroups(audit, category) {

        const data = getCategoryData(audit, category.key);

        const groups = [];

        const definitions = METRIC_GROUPS[category.key] || [];


        definitions.forEach((definition) => {

            const checks = [];

            definition.checks.forEach((check) => {

                const result = createMetricCheck(
                    category.key,
                    check
                );

                if (result) {
                    checks.push(result);
                }

            });


            if (checks.length) {

                groups.push({
                    title: definition.title,
                    checks
                });

            }

        });


        if (category.key === "security") {

            const headers = data.securityHeaders || {};

            const headerChecks = [
                ["Strict Transport Security", "strictTransportSecurity"],
                ["Content Security Policy", "contentSecurityPolicy"],
                ["X-Content-Type-Options", "xContentTypeOptions"],
                ["Referrer Policy", "referrerPolicy"],
                ["Permissions Policy", "permissionsPolicy"],
                ["Clickjacking Protection", "clickjackingProtection"]
            ];


            const checks = [];


            headerChecks.forEach(([label, key]) => {

                if (headers[key] === undefined) return;

                const value = headers[key];

                const status = value === true
                    ? "passed"
                    : "attention";


                const details = element("details", "report-check");

                const summary = element("summary", "report-check-summary");

                const main = element("div", "report-check-main");

                main.appendChild(
                    element("span", "report-check-title", label)
                );

                main.appendChild(
                    element("span", "report-check-subtitle", "Security response header check")
                );


                const right = element("div", "report-check-result");

                right.appendChild(
                    element(
                        "span",
                        `report-status-badge ${status}`,
                        statusLabel(status)
                    )
                );


                summary.append(main, right);
                details.appendChild(summary);


                const body = element("div", "report-check-body");

                body.appendChild(
                    element(
                        "p",
                        "",
                        value
                            ? "The assessment reports this protection as present."
                            : "The assessment reports this protection as missing or not correctly configured."
                    )
                );

                details.appendChild(body);


                checks.push({
                    element: details,
                    status,
                    label,
                    value
                });

            });


            if (checks.length) {

                groups.push({
                    title: "Security Response Headers",
                    checks
                });

            }

        }


        const findings = getFindings(data);


        if (findings.length) {

            groups.push({
                title: "Issues Requiring Attention",
                findings
            });

        }


        if (!groups.length) {

            groups.push({
                title: "Assessment Information",
                message: "No structured metrics or findings were returned for this category."
            });

        }


        return groups;
    }


    // =========================================
    // CATEGORY CHAPTER
    // =========================================

    function createCategoryChapter(audit, category, index) {

        const data = getCategoryData(audit, category.key);

        const score = getCategoryScore(audit, category.key);

        const findings = getFindings(data);

        const groups = buildCategoryGroups(audit, category);

        const chapter = element(
            "section",
            "report-chapter"
        );

        chapter.id = `report-${category.key}`;


        const heading = element("div", "report-chapter-heading");

        const icon = element("div", "report-chapter-icon");

        icon.appendChild(
            element("i", "", "")
        );

        icon.firstElementChild.setAttribute(
            "data-lucide",
            category.icon
        );


        const titleArea = element("div", "report-chapter-title");

        titleArea.appendChild(
            element("span", "report-chapter-number", `CHAPTER ${index + 1}`)
        );

        titleArea.appendChild(
            element("h3", "", category.label)
        );

        titleArea.appendChild(
            element("p", "", category.description)
        );


        const scoreBox = element("div", "report-chapter-score");

        scoreBox.appendChild(
            element(
                "strong",
                "",
                score !== null ? `${score}/100` : "N/A"
            )
        );

        scoreBox.appendChild(
            element("span", "", `${findings.length} finding(s)`)
        );


        heading.append(icon, titleArea, scoreBox);

        chapter.appendChild(heading);


        groups.forEach((group) => {

            const groupBox = element("div", "report-group");

            const groupHeading = element("h4", "report-group-heading", group.title);

            groupBox.appendChild(groupHeading);


            if (group.checks) {

                group.checks.forEach((check) => {
                    groupBox.appendChild(check.element);
                });

            }


            if (group.findings) {

                group.findings.forEach((finding) => {

                    groupBox.appendChild(
                        createFindingDetails(
                            finding,
                            category.key
                        )
                    );

                });

            }


            if (group.message) {

                groupBox.appendChild(
                    element("p", "report-empty-message", group.message)
                );

            }


            chapter.appendChild(groupBox);

        });


        return chapter;
    }


    // =========================================
    // ACTION ITEMS
    // =========================================

    function renderActionItems(audit) {

        const container = element("div", "report-action-groups");

        const allFindings = [];

        CATEGORIES.forEach((category) => {

            getFindings(
                getCategoryData(audit, category.key)
            ).forEach((finding) => {

                allFindings.push({
                    ...finding,
                    category: category
                });

            });

        });


        if (!allFindings.length) {

            container.appendChild(
                element(
                    "div",
                    "report-no-actions",
                    "No issues were reported by the completed assessment checks."
                )
            );

            return container;
        }


        const priorities = [
            "critical",
            "high",
            "medium",
            "low"
        ];


        priorities.forEach((priority) => {

            const items = allFindings.filter((finding) => {

                return normalizeSeverity(
                    finding.severity || finding.impact
                ) === priority;

            });


            if (!items.length) return;


            const group = element(
                "details",
                `report-priority-group ${priority}`
            );

            group.open = priority === "critical" || priority === "high";


            const summary = element("summary", "report-priority-heading");

            summary.appendChild(
                element(
                    "span",
                    "report-priority-title",
                    `${priority.charAt(0).toUpperCase()}${priority.slice(1)} priority`
                )
            );

            summary.appendChild(
                element(
                    "span",
                    "report-priority-count",
                    String(items.length)
                )
            );


            group.appendChild(summary);


            items.forEach((finding) => {

                const item = element("div", "report-action-item");

                const info = element("div", "report-action-info");

                info.appendChild(
                    element(
                        "strong",
                        "",
                        finding.message ||
                        finding.description ||
                        finding.id ||
                        "Issue detected"
                    )
                );

                info.appendChild(
                    element(
                        "span",
                        "",
                        finding.category.label
                    )
                );


                const button = element(
                    "button",
                    "report-action-link",
                    "View details"
                );

                button.type = "button";

                button.addEventListener("click", () => {

                    const chapter = document.getElementById(
                        `report-${finding.category.key}`
                    );

                    if (chapter) {

                        chapter.scrollIntoView({
                            behavior: "smooth",
                            block: "start"
                        });

                        const matching = Array.from(
                            chapter.querySelectorAll(".report-finding")
                        ).find((node) => {

                            return node.textContent.includes(
                                finding.message ||
                                finding.description ||
                                finding.id ||
                                ""
                            );

                        });

                        if (matching) {
                            matching.open = true;
                        }

                    }

                });


                item.append(info, button);

                group.appendChild(item);

            });


            container.appendChild(group);

        });


        return container;
    }


    // =========================================
    // WHAT'S WORKING
    // =========================================

    function renderWorkingChecks(audit) {

        const container = element("div", "report-working-groups");

        let totalPassed = 0;


        CATEGORIES.forEach((category) => {

            const groups = buildCategoryGroups(audit, category);

            const passed = [];


            groups.forEach((group) => {

                group.checks?.forEach((check) => {

                    if (check.status === "passed") {
                        passed.push(check);
                    }

                });

            });


            if (!passed.length) return;


            totalPassed += passed.length;


            const groupBox = element("div", "report-working-category");

            const heading = element("div", "report-working-heading");

            heading.appendChild(
                element("strong", "", category.label)
            );

            heading.appendChild(
                element("span", "", `${passed.length} passed`)
            );


            groupBox.appendChild(heading);


            passed.forEach((check) => {

                const item = element("div", "report-working-item");

                item.appendChild(
                    element("span", "report-working-check", check.label)
                );

                item.appendChild(
                    element("span", "report-working-value", formatValue(check.value))
                );

                groupBox.appendChild(item);

            });


            container.appendChild(groupBox);

        });


        if (!totalPassed) {

            container.appendChild(
                element(
                    "p",
                    "report-empty-message",
                    "No individual passing checks were available to display. Review the detailed report for the measurements collected."
                )
            );

        }


        return {
            container,
            totalPassed
        };
    }


    // =========================================
    // CATEGORY SCORECARDS
    // =========================================

    function renderCategoryCards(audit) {

        const grid = element("div", "report-category-grid");


        CATEGORIES.forEach((category) => {

            const score = getCategoryScore(audit, category.key);

            const findings = getFindings(
                getCategoryData(audit, category.key)
            );


            const card = element(
                "a",
                "report-category-card"
            );

            card.href = `#report-${category.key}`;


            const top = element("div", "report-category-card-top");

            const icon = element("span", "report-category-icon");

            icon.appendChild(
                element("i", "", "")
            );

            icon.firstElementChild.setAttribute(
                "data-lucide",
                category.icon
            );


            const value = element(
                "strong",
                "report-category-score",
                score !== null ? `${score}/100` : "N/A"
            );


            top.append(icon, value);


            card.appendChild(top);

            card.appendChild(
                element("h4", "", category.label)
            );

            card.appendChild(
                element(
                    "p",
                    "",
                    `${findings.length} finding(s)`
                )
            );


            const track = element("div", "report-score-track");

            const fill = element("div", "report-score-fill");

            const numericScore = Number(score);

            fill.style.width =
                score !== null && Number.isFinite(numericScore)
                    ? `${Math.max(0, Math.min(100, numericScore))}%`
                    : "0%";

            track.appendChild(fill);

            card.appendChild(track);

            grid.appendChild(card);

        });


        return grid;
    }


    // =========================================
    // TABLE OF CONTENTS
    // =========================================

    function renderContents() {

        const nav = element("nav", "report-contents");

        nav.appendChild(
            element("h3", "", "Report contents")
        );


        const list = element("div", "report-contents-list");


        CATEGORIES.forEach((category, index) => {

            const link = element(
                "a",
                "report-contents-link",
                `${String(index + 1).padStart(2, "0")}  ${category.label}`
            );

            link.href = `#report-${category.key}`;

            list.appendChild(link);

        });


        nav.appendChild(list);

        return nav;
    }


    // =========================================
    // OVERALL SUMMARY
    // =========================================

    function createOverallSummary(audit, score, findingsCount) {

        const summary = element("div", "report-health-summary");


        let message = "The assessment has collected website quality information.";

        if (score >= 90) {
            message = "The website achieved a strong overall quality score. Review the detailed report for any remaining improvements.";
        } else if (score >= 75) {
            message = "The website performed well overall, but some areas may benefit from improvement.";
        } else if (score >= 50) {
            message = "The assessment identified several areas that could be improved.";
        } else if (score !== null) {
            message = "The assessment identified significant issues that should be reviewed.";
        }


        summary.appendChild(
            element("h3", "", "Assessment overview")
        );

        summary.appendChild(
            element("p", "", message)
        );


        const status = audit.status || "completed";

        summary.appendChild(
            element(
                "span",
                `report-overall-status ${status}`,
                `Assessment status: ${status}`
            )
        );


        summary.appendChild(
            element(
                "span",
                "report-overall-findings",
                `${findingsCount} finding(s) recorded`
            )
        );


        return summary;
    }


    // =========================================
    // MAIN REPORT RENDERER
    // =========================================

    function render(mount, audit, options = {}) {

        if (!mount || !audit) {
            console.error("Report renderer requires a mount element and audit data.");
            return;
        }


        window.currentLaunchReadyAudit = audit;

        mount.replaceChildren();


        const report = element("div", "launchready-report");


        const score =
            audit.overallScore ??
            audit.scoring?.overallScore ??
            null;


        const websiteUrl =
            audit.finalUrl ||
            audit.requestedUrl ||
            "Unknown website";


        const allFindings = [];

        CATEGORIES.forEach((category) => {

            getFindings(
                getCategoryData(audit, category.key)
            ).forEach((finding) => {
                allFindings.push(finding);
            });

        });


        const findingsCount = allFindings.length;


        // =====================================
        // REPORT HEADER
        // =====================================

        const header = element("header", "report-main-header");

        const brand = element("div", "report-brand");

        brand.appendChild(
            element("span", "report-brand-mark", "L")
        );

        const brandText = element("div", "report-brand-text");

        brandText.appendChild(
            element("strong", "", "LaunchReady QA")
        );

        brandText.appendChild(
            element("span", "", "WEBSITE QUALITY REPORT")
        );

        brand.appendChild(brandText);


        const actions = element("div", "report-header-actions");


        const printButton = element(
            "button",
            "report-secondary-button",
            "Print / Save PDF"
        );

        printButton.type = "button";

        printButton.addEventListener("click", () => {
            window.print();
        });


        const closeButton = element(
            "button",
            "report-secondary-button",
            "Close report"
        );

        closeButton.type = "button";

        closeButton.addEventListener("click", () => {

            if (typeof options.onClose === "function") {
                options.onClose();
            } else {
                mount.closest("#auditResults").hidden = true;
            }

        });


        actions.append(printButton, closeButton);

        header.append(brand, actions);

        report.appendChild(header);


        // =====================================
        // WEBSITE INFORMATION
        // =====================================

        const websiteHeader = element("section", "report-website-header");

        websiteHeader.appendChild(
            element("span", "report-eyebrow", "WEBSITE ASSESSMENT")
        );

        websiteHeader.appendChild(
            element("h2", "", "Website Quality Report")
        );


        const url = element("a", "report-website-url", websiteUrl);

        try {

            const safeUrl = new URL(websiteUrl);

            if (["https:", "http:"].includes(safeUrl.protocol)) {

                url.href = safeUrl.href;
                url.target = "_blank";
                url.rel = "noopener noreferrer";

            }

        } catch {
            url.removeAttribute("href");
        }


        websiteHeader.appendChild(url);


        const metadata = element("div", "report-metadata");

        metadata.appendChild(
            element(
                "span",
                "",
                `Assessed: ${formatDate(audit.createdAt || audit.updatedAt)}`
            )
        );

        metadata.appendChild(
            element(
                "span",
                "",
                `Status: ${audit.status || "completed"}`
            )
        );

        metadata.appendChild(
            element(
                "span",
                "",
                `${findingsCount} findings`
            )
        );


        websiteHeader.appendChild(metadata);

        report.appendChild(websiteHeader);


        // =====================================
        // OVERALL HEALTH
        // =====================================

        const health = element("section", "report-overall-section");

        const scoreCard = element("div", "report-overall-score-card");

        const scoreRing = element("div", "report-score-ring");

        scoreRing.style.setProperty(
            "--score",
            score !== null ? Math.max(0, Math.min(100, Number(score))) : 0
        );


        scoreRing.appendChild(
            element(
                "strong",
                "",
                score !== null ? score : "N/A"
            )
        );

        scoreRing.appendChild(
            element("span", "", "OUT OF 100")
        );


        scoreCard.appendChild(
            element("span", "report-eyebrow", "OVERALL HEALTH")
        );

        scoreCard.appendChild(scoreRing);

        scoreCard.appendChild(
            element("h3", "", scoreLabel(score))
        );


        const overview = createOverallSummary(
            audit,
            score,
            findingsCount
        );


        health.append(scoreCard, overview);

        report.appendChild(health);


        // =====================================
        // CATEGORY SCORES
        // =====================================

        const categorySection = element("section", "report-section");

        categorySection.appendChild(
            element("span", "report-eyebrow", "QUALITY BREAKDOWN")
        );

        categorySection.appendChild(
            element("h3", "report-section-title", "Assessment categories")
        );

        categorySection.appendChild(
            element(
                "p",
                "report-section-description",
                "Explore the results across all six areas of website quality."
            )
        );

        categorySection.appendChild(
            renderCategoryCards(audit)
        );

        report.appendChild(categorySection);


        // =====================================
        // WORKING AND ACTION ITEMS
        // =====================================

        const insights = element("section", "report-section");

        insights.appendChild(
            element("span", "report-eyebrow", "KEY FINDINGS")
        );

        insights.appendChild(
            element("h3", "report-section-title", "Assessment highlights")
        );


        const insightGrid = element("div", "report-insights-grid");


        const working = renderWorkingChecks(audit);

        const workingPanel = element("div", "report-insight-panel working");

        workingPanel.appendChild(
            element("h4", "", "What's working")
        );

        workingPanel.appendChild(
            element(
                "p",
                "report-panel-description",
                `${working.totalPassed} checks with passing evidence`
            )
        );

        workingPanel.appendChild(working.container);


        const actionPanel = element("div", "report-insight-panel actions");

        actionPanel.appendChild(
            element("h4", "", "Action items")
        );

        actionPanel.appendChild(
            element(
                "p",
                "report-panel-description",
                "Issues grouped by priority"
            )
        );

        actionPanel.appendChild(
            renderActionItems(audit)
        );


        insightGrid.append(workingPanel, actionPanel);

        insights.appendChild(insightGrid);

        report.appendChild(insights);


        // =====================================
        // DETAILED REPORT TOOLBAR
        // =====================================

        const detailed = element("section", "report-section report-detailed-section");

        detailed.id = "detailedReport";


        detailed.appendChild(
            element("span", "report-eyebrow", "TECHNICAL BREAKDOWN")
        );

        detailed.appendChild(
            element("h3", "report-section-title", "Detailed assessment report")
        );

        detailed.appendChild(
            element(
                "p",
                "report-section-description",
                "Explore the checks, measurements, findings and evidence collected during the assessment."
            )
        );


        const toolbar = element("div", "report-toolbar");

        const search = element("input", "report-search");

        search.type = "search";
        search.placeholder = "Search checks, findings or categories...";
        search.setAttribute("aria-label", "Search detailed report");


        const toolbarActions = element("div", "report-toolbar-actions");

        const expandButton = element(
            "button",
            "report-toolbar-button",
            "Expand all"
        );

        const collapseButton = element(
            "button",
            "report-toolbar-button",
            "Collapse all"
        );


        toolbarActions.append(expandButton, collapseButton);

        toolbar.append(search, toolbarActions);

        detailed.appendChild(toolbar);


        // =====================================
        // DETAILED REPORT LAYOUT
        // =====================================

        const layout = element("div", "report-detail-layout");

        const contents = renderContents();

        const chapters = element("div", "report-chapters");


        CATEGORIES.forEach((category, index) => {

            chapters.appendChild(
                createCategoryChapter(
                    audit,
                    category,
                    index
                )
            );

        });


        layout.append(contents, chapters);

        detailed.appendChild(layout);

        report.appendChild(detailed);


        // =====================================
        // SEARCH
        // =====================================

        search.addEventListener("input", () => {

            const query = search.value.trim().toLowerCase();

            chapters.querySelectorAll(".report-chapter").forEach((chapter) => {

                const matches = chapter.textContent.toLowerCase().includes(query);

                chapter.hidden = !matches;

            });

            contents.querySelectorAll(".report-contents-link").forEach((link) => {

                const target = document.querySelector(link.getAttribute("href"));

                link.hidden = target ? target.hidden : false;

            });

        });


        // =====================================
        // EXPAND / COLLAPSE
        // =====================================

        expandButton.addEventListener("click", () => {

            chapters.querySelectorAll("details").forEach((item) => {
                item.open = true;
            });

        });


        collapseButton.addEventListener("click", () => {

            chapters.querySelectorAll("details").forEach((item) => {
                item.open = false;
            });

        });


        // =====================================
        // REPORT FOOTER
        // =====================================

        const footer = element("footer", "report-footer");

        footer.appendChild(
            element("strong", "", "LaunchReady QA")
        );

        footer.appendChild(
            element(
                "p",
                "",
                "Automated website quality assessment. Results represent the checks and measurements collected during this assessment, not a guarantee of complete website quality or security."
            )
        );

        report.appendChild(footer);


        mount.appendChild(report);


        if (window.lucide) {
            window.lucide.createIcons();
        }

    }


    // =========================================
    // PUBLIC API
    // =========================================

    window.LaunchReadyReport = {
        render
    };

})();