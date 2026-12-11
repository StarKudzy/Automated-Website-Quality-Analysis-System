"use strict";

// Analyse website SEO using actual page content
const analyzeSEO = async (page) => {

    if (!page || page.isClosed()) {
        throw new Error("A valid browser page is required.");
    }

    // Extract SEO information directly from the page
    const data = await page.evaluate(() => {

        const getMetaContent = (name) => {
            const element = document.querySelector(
                `meta[name="${name}"]`
            );

            return element
                ? element.getAttribute("content")?.trim() || null
                : null;
        };

        const getPropertyContent = (property) => {
            const element = document.querySelector(
                `meta[property="${property}"]`
            );

            return element
                ? element.getAttribute("content")?.trim() || null
                : null;
        };

        const title = document.title.trim();

        const description = getMetaContent("description");

        const robots = [
            getMetaContent("robots"),
            getMetaContent("googlebot")
        ].filter(Boolean).join(" ").toLowerCase();

        const canonicalElement = document.querySelector(
            'link[rel="canonical"]'
        );

        const canonical = canonicalElement
            ? canonicalElement.href
            : null;

        const headings = Array.from(
            document.querySelectorAll("h1, h2, h3, h4, h5, h6")
        ).map((heading) => ({
            level: Number(heading.tagName.substring(1)),
            text: heading.innerText.trim()
        }));

        const images = Array.from(
            document.querySelectorAll("img")
        ).map((image) => ({
            src: image.currentSrc || image.src,
            hasAlt: image.hasAttribute("alt"),
            alt: image.getAttribute("alt")
        }));

        const links = Array.from(
            document.querySelectorAll("a[href]")
        ).map((link) => {

            const imageAlt = Array.from(
                link.querySelectorAll("img[alt]")
            ).some((image) => image.alt.trim().length > 0);

            const accessibleText = [
                link.innerText,
                link.getAttribute("aria-label")
            ].some((value) => value && value.trim().length > 0);

            return {
                href: link.href,
                hasAccessibleName: accessibleText || imageAlt
            };

        });

        const viewport = getMetaContent("viewport");

        return {

            title,

            description,

            language: document.documentElement.lang || null,

            robots,

            canonical,

            viewport,

            headings,

            images,

            links,

            openGraph: {
                title: getPropertyContent("og:title"),
                description: getPropertyContent("og:description"),
                image: getPropertyContent("og:image"),
                url: getPropertyContent("og:url")
            },

            twitter: {
                title: getMetaContent("twitter:title"),
                description: getMetaContent("twitter:description"),
                image: getMetaContent("twitter:image")
            }

        };

    });

    // Store SEO findings
    const findings = [];

    const addFinding = (
        id,
        severity,
        message,
        recommendation,
        details = null
    ) => {

        findings.push({
            id,
            severity,
            message,
            recommendation,
            details
        });

    };

    // 1. Page title
    if (!data.title) {

        addFinding(
            "missing-title",
            "high",
            "The page does not have a title.",
            "Add a unique and descriptive HTML title."
        );

    } else if (data.title.length < 30 || data.title.length > 60) {

        addFinding(
            "title-length",
            "low",
            "The page title is outside the commonly recommended length of 30–60 characters.",
            "Review the title to ensure it is descriptive and concise.",
            { characterCount: data.title.length }
        );

    }

    // 2. Meta description
    if (!data.description) {

        addFinding(
            "missing-description",
            "medium",
            "The page does not have a meta description.",
            "Add a unique description that summarises the page."
        );

    } else if (
        data.description.length < 120 ||
        data.description.length > 160
    ) {

        addFinding(
            "description-length",
            "low",
            "The meta description is outside the commonly recommended length of 120–160 characters.",
            "Review the description for clarity and relevance.",
            { characterCount: data.description.length }
        );

    }

    // 3. Search engine indexing
    const noIndex = data.robots
        .split(/[,\s]+/)
        .includes("noindex");

    if (noIndex) {

        addFinding(
            "noindex-directive",
            "high",
            "The page contains a noindex directive.",
            "Remove the noindex directive if the page should appear in search results."
        );

    }

    // 4. Canonical URL
    if (!data.canonical) {

        addFinding(
            "missing-canonical",
            "low",
            "The page does not declare a canonical URL.",
            "Consider adding a canonical URL to identify the preferred version of the page."
        );

    } else {

        try {

            const canonicalUrl = new URL(data.canonical);

            if (
                !["http:", "https:"].includes(canonicalUrl.protocol)
            ) {
                throw new Error("Invalid canonical protocol.");
            }

        } catch (error) {

            addFinding(
                "invalid-canonical",
                "medium",
                "The canonical URL is invalid.",
                "Provide a valid absolute HTTP or HTTPS canonical URL."
            );

        }

    }

    // 5. Heading structure
    const h1Headings = data.headings.filter(
        (heading) => heading.level === 1
    );

    if (h1Headings.length === 0) {

        addFinding(
            "missing-h1",
            "medium",
            "The page does not contain an H1 heading.",
            "Add a clear main heading that describes the page."
        );

    } else if (h1Headings.length > 1) {

        addFinding(
            "multiple-h1",
            "low",
            "The page contains multiple H1 headings.",
            "Review the heading structure to ensure the main topic is clear.",
            { count: h1Headings.length }
        );

    }

    // Detect skipped heading levels
    let previousLevel = 0;

    for (const heading of data.headings) {

        if (
            previousLevel > 0 &&
            heading.level > previousLevel + 1
        ) {

            addFinding(
                "heading-hierarchy",
                "low",
                "The heading structure skips a heading level.",
                "Use a logical heading hierarchy.",
                {
                    previousLevel,
                    currentLevel: heading.level
                }
            );

            break;

        }

        previousLevel = heading.level;

    }

    // 6. Image alternative text
    const imagesWithoutAlt = data.images.filter(
        (image) => !image.hasAlt
    );

    if (imagesWithoutAlt.length > 0) {

        addFinding(
            "missing-image-alt",
            "medium",
            "Some images do not have an alt attribute.",
            "Add appropriate alternative text or an empty alt attribute for decorative images.",
            {
                count: imagesWithoutAlt.length,
                images: imagesWithoutAlt.slice(0, 20)
            }
        );

    }

    // 7. HTML language
    if (!data.language) {

        addFinding(
            "missing-language",
            "low",
            "The HTML document does not declare its language.",
            "Add an appropriate lang attribute to the HTML element."
        );

    }

    // 8. Mobile viewport
    if (!data.viewport) {

        addFinding(
            "missing-viewport",
            "medium",
            "The page does not declare a viewport meta tag.",
            "Add a responsive viewport configuration."
        );

    }

    // 9. Social sharing metadata
    if (!data.openGraph.title) {

        addFinding(
            "missing-og-title",
            "low",
            "Open Graph title metadata is missing.",
            "Add og:title metadata for social sharing."
        );

    }

    if (!data.openGraph.description) {

        addFinding(
            "missing-og-description",
            "low",
            "Open Graph description metadata is missing.",
            "Add og:description metadata."
        );

    }

    if (!data.openGraph.image) {

        addFinding(
            "missing-og-image",
            "low",
            "Open Graph image metadata is missing.",
            "Add og:image metadata for social sharing."
        );

    }

    // 10. Links without accessible names
    const linksWithoutNames = data.links.filter(
        (link) => !link.hasAccessibleName
    );

    if (linksWithoutNames.length > 0) {

        addFinding(
            "empty-link-text",
            "medium",
            "Some links do not have an accessible text name.",
            "Add descriptive link text or an appropriate accessible label.",
            {
                count: linksWithoutNames.length,
                links: linksWithoutNames.slice(0, 20)
            }
        );

    }

    // Return structured SEO results
    return {

        category: "seo",

        pageUrl: page.url(),

        summary: {

            totalFindings: findings.length,

            high: findings.filter(
                (item) => item.severity === "high"
            ).length,

            medium: findings.filter(
                (item) => item.severity === "medium"
            ).length,

            low: findings.filter(
                (item) => item.severity === "low"
            ).length

        },

        metrics: {

            title: data.title,

            titleLength: data.title.length,

            description: data.description,

            descriptionLength: data.description
                ? data.description.length
                : 0,

            language: data.language,

            indexable: !noIndex,

            canonical: data.canonical,

            headingCount: data.headings.length,

            h1Count: h1Headings.length,

            imageCount: data.images.length,

            imagesWithoutAlt: imagesWithoutAlt.length,

            linkCount: data.links.length,

            linksWithoutAccessibleNames:
                linksWithoutNames.length,

            openGraph: data.openGraph,

            twitter: data.twitter

        },

        findings,

        measuredAt: new Date().toISOString()

    };

};

module.exports = {
    analyzeSEO
};