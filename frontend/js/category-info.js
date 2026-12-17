"use strict";

(() => {

    // =========================================
    // CATEGORY INFORMATION
    // =========================================

    const CATEGORY_DETAILS = {

        performance: {
            title: "Performance",
            icon: "gauge",

            description:
                "Evaluate how quickly a website loads and how efficiently its resources are processed by the browser.",

            checks: [
                "Time to First Byte (TTFB): measures how quickly the server begins responding.",
                "First Contentful Paint (FCP): measures when the first visible content appears.",
                "Largest Contentful Paint (LCP): measures when the largest visible content element appears.",
                "Cumulative Layout Shift (CLS): identifies unexpected layout movement.",
                "Total Blocking Time estimate: evaluates long browser tasks that may delay interaction.",
                "DNS, TCP and TLS timing: measures connection establishment.",
                "DOM loading time and total page loading time.",
                "Number of page resources and transferred resource sizes."
            ],

            importance:
                "Good performance improves user experience, reduces waiting time and helps visitors interact with a website without unnecessary delays.",

            method:
                "LaunchReady QA uses Playwright and browser Performance APIs to collect timing information during an automated browser visit.",

            limitations:
                "These are automated laboratory measurements from a browser session. They are not real-user field measurements or a complete Lighthouse performance score. The blocking-time metric is an estimate based on observed long tasks."
        },


        accessibility: {
            title: "Accessibility",
            icon: "accessibility",

            description:
                "Evaluate whether a website can be accessed and used by people with different abilities and assistive technologies.",

            checks: [
                "Colour contrast between foreground and background elements.",
                "Missing accessible names and labels.",
                "HTML document language declarations.",
                "Links that rely only on colour to communicate their purpose.",
                "Touch target size and spacing.",
                "Image alternative text and other accessibility attributes.",
                "Other accessibility violations detected by Axe-core."
            ],

            importance:
                "Accessible websites make information and functionality available to a wider range of people, including users who rely on screen readers, keyboard navigation or other assistive technologies.",

            method:
                "LaunchReady QA uses Axe-core through Playwright to run automated accessibility rules based on WCAG 2.0 A/AA, WCAG 2.1 A/AA and WCAG 2.2 AA criteria. Results include violation severity, affected elements and guidance.",

            limitations:
                "Automated testing cannot establish complete WCAG compliance. Some checks require manual keyboard testing, screen-reader testing and human evaluation."
        },


        seo: {
            title: "Search Engine Optimisation (SEO)",
            icon: "search",

            description:
                "Inspect important page elements that help search engines understand a website's content.",

            checks: [
                "Page title presence and length.",
                "Meta description presence and length.",
                "Robots meta directives, including noindex.",
                "Canonical URL declaration.",
                "Heading structure and H1 presence.",
                "Image alternative text attributes.",
                "HTML language declaration.",
                "Mobile viewport metadata.",
                "Open Graph and Twitter metadata.",
                "Accessible names for links."
            ],

            importance:
                "Well-structured pages provide clearer information to search engines and improve how website content may appear in search results and social media previews.",

            method:
                "LaunchReady QA examines the audited page's HTML document, metadata, headings, links and image attributes.",

            limitations:
                "SEO checks use automated rules and recommendations. They do not predict Google rankings or evaluate backlinks, content authority, actual indexing status or the entire website's search performance."
        },


        functionality: {
            title: "Functionality",
            icon: "link",

            description:
                "Check whether links and important page resources can be reached successfully.",

            checks: [
                "Extracts HTTP and HTTPS links from the audited page.",
                "Checks whether links return successful responses.",
                "Identifies broken links and HTTP errors.",
                "Identifies links that redirect to another destination.",
                "Identifies unreachable links and request timeouts.",
                "Identifies restricted destinations.",
                "Checks images for loading failures.",
                "Distinguishes unreachable links from confirmed broken links."
            ],

            importance:
                "Broken links and missing resources can interrupt navigation, reduce user confidence and prevent visitors from accessing important information.",

            method:
                "LaunchReady QA extracts unique links and checks their HTTP responses using controlled requests. It uses HEAD requests with GET fallback where necessary.",

            limitations:
                "The assessment checks links found on the audited page. A timeout does not automatically mean a link is broken. It does not perform complete testing of forms, checkout processes or every interactive feature."
        },


        responsiveness: {
            title: "Responsiveness",
            icon: "monitor-smartphone",

            description:
                "Evaluate how a website's layout behaves across different screen sizes.",

            checks: [
                "Mobile viewport layout.",
                "Tablet viewport layout.",
                "Desktop viewport layout.",
                "Horizontal overflow beyond the viewport.",
                "Elements extending outside the visible page area.",
                "Presence of viewport metadata.",
                "Potential layout issues at different screen widths."
            ],

            importance:
                "Visitors access websites using phones, tablets, laptops and desktop computers. A responsive layout helps maintain usability across different screen sizes.",

            method:
                "LaunchReady QA uses Playwright to open the website at three viewport sizes and inspect its layout and overflow behaviour.",

            limitations:
                "Testing three viewport sizes does not guarantee compatibility with every device or browser. It does not replace manual visual testing or testing of all touch interactions."
        },


        security: {
            title: "Security",
            icon: "shield-check",

            description:
                "Inspect basic website security configuration and identify common security-related weaknesses.",

            checks: [
                "HTTPS usage and secure page delivery.",
                "Mixed content loaded over insecure connections.",
                "HTTP Strict Transport Security (HSTS).",
                "Content Security Policy (CSP).",
                "X-Content-Type-Options.",
                "Referrer-Policy.",
                "Permissions-Policy.",
                "Clickjacking protection through X-Frame-Options or CSP frame-ancestors."
            ],

            importance:
                "Correct security configuration helps protect website visitors, reduces exposure to common browser-based risks and establishes safer communication between browsers and servers.",

            method:
                "LaunchReady QA examines the page's connection protocol, loaded resources and HTTP response security headers.",

            limitations:
                "These are basic security configuration checks, not penetration testing. They do not establish that a website is free from vulnerabilities or evaluate its complete application security."
        }

    };


    // =========================================
    // FIND CATEGORY CARDS
    // =========================================

    const categoryCards =
        document.querySelectorAll(".category-card");

    if (!categoryCards.length) {
        return;
    }


    // =========================================
    // CREATE INFORMATION DIALOG
    // =========================================

    const dialog = document.createElement("dialog");

    dialog.className = "category-info-dialog";

    dialog.setAttribute(
        "aria-labelledby",
        "categoryInfoTitle"
    );

    dialog.innerHTML = `

        <div class="category-info-panel">

            <div class="category-info-header">

                <div class="category-info-heading">

                    <span class="category-info-kicker">
                        ASSESSMENT DETAILS
                    </span>

                    <h2 id="categoryInfoTitle"></h2>

                </div>

                <button
                    type="button"
                    class="category-info-close"
                    id="closeCategoryInfo"
                    aria-label="Close assessment information">

                    <i data-lucide="x"></i>

                </button>

            </div>


            <p
                class="category-info-description"
                id="categoryInfoDescription">
            </p>


            <div class="category-info-body">

                <section class="category-info-block">

                    <h3>
                        <i data-lucide="list-check"></i>
                        What we check
                    </h3>

                    <ul id="categoryInfoChecks"></ul>

                </section>


                <section class="category-info-block">

                    <h3>
                        <i data-lucide="lightbulb"></i>
                        Why it matters
                    </h3>

                    <p id="categoryInfoImportance"></p>

                </section>


                <section class="category-info-block">

                    <h3>
                        <i data-lucide="settings"></i>
                        How LaunchReady QA tests it
                    </h3>

                    <p id="categoryInfoMethod"></p>

                </section>


                <section class="category-info-note">

                    <h3>
                        <i data-lucide="info"></i>
                        Assessment scope
                    </h3>

                    <p id="categoryInfoLimitations"></p>

                </section>

            </div>


            <div class="category-info-footer">

                <button
                    type="button"
                    class="category-info-done"
                    id="categoryInfoDone">

                    Got it

                </button>

            </div>

        </div>

    `;

    document.body.appendChild(dialog);


    // =========================================
    // DIALOG ELEMENTS
    // =========================================

    const titleElement =
        dialog.querySelector("#categoryInfoTitle");

    const descriptionElement =
        dialog.querySelector("#categoryInfoDescription");

    const checksElement =
        dialog.querySelector("#categoryInfoChecks");

    const importanceElement =
        dialog.querySelector("#categoryInfoImportance");

    const methodElement =
        dialog.querySelector("#categoryInfoMethod");

    const limitationsElement =
        dialog.querySelector("#categoryInfoLimitations");

    const closeButton =
        dialog.querySelector("#closeCategoryInfo");

    const doneButton =
        dialog.querySelector("#categoryInfoDone");


    let activeCard = null;


    // =========================================
    // RENDER CHECK LIST
    // =========================================

    function renderChecks(checks) {

        checksElement.replaceChildren();

        checks.forEach((check) => {

            const item = document.createElement("li");

            const icon = document.createElement("span");

            icon.className = "category-check-icon";

            icon.textContent = "✓";

            const text = document.createElement("span");

            text.textContent = check;

            item.append(icon, text);

            checksElement.appendChild(item);

        });

    }


    // =========================================
    // OPEN CATEGORY INFORMATION
    // =========================================

    function openCategoryInformation(key, card) {

        const details = CATEGORY_DETAILS[key];

        if (!details) {
            return;
        }

        activeCard = card;

        titleElement.textContent = details.title;

        descriptionElement.textContent =
            details.description;

        importanceElement.textContent =
            details.importance;

        methodElement.textContent =
            details.method;

        limitationsElement.textContent =
            details.limitations;

        renderChecks(details.checks);


        categoryCards.forEach((item) => {
            item.setAttribute("aria-expanded", "false");
        });

        card.setAttribute("aria-expanded", "true");


        if (window.lucide) {
            window.lucide.createIcons();
        }

        dialog.showModal();

    }


    // =========================================
    // CLOSE CATEGORY INFORMATION
    // =========================================

    function closeCategoryInformation() {

        if (dialog.open) {
            dialog.close();
        }

    }


    closeButton.addEventListener(
        "click",
        closeCategoryInformation
    );

    doneButton.addEventListener(
        "click",
        closeCategoryInformation
    );


    dialog.addEventListener("close", () => {

        categoryCards.forEach((card) => {
            card.setAttribute("aria-expanded", "false");
        });

        if (activeCard) {
            activeCard.focus();
            activeCard = null;
        }

    });


    // Close when clicking outside the dialog content

    dialog.addEventListener("click", (event) => {

        if (event.target === dialog) {
            closeCategoryInformation();
        }

    });


    // =========================================
    // MAKE CATEGORY CARDS INTERACTIVE
    // =========================================

    categoryCards.forEach((card) => {

        const icon = card.querySelector(".category-icon");

        if (!icon) {
            return;
        }

        const key = Object.keys(CATEGORY_DETAILS).find(
            (category) => icon.classList.contains(category)
        );

        if (!key) {
            return;
        }

        const details = CATEGORY_DETAILS[key];

        card.dataset.category = key;

        card.setAttribute("role", "button");

        card.setAttribute("tabindex", "0");

        card.setAttribute("aria-haspopup", "dialog");

        card.setAttribute("aria-expanded", "false");

        card.setAttribute(
            "aria-label",
            `Learn more about ${details.title} assessment`
        );


        // Add visual indication that the card is clickable

        const learnMore = document.createElement("span");

        learnMore.className = "category-learn-more";

        learnMore.textContent = "Explore assessment checks";


        const arrow = document.createElement("i");

        arrow.setAttribute("data-lucide", "arrow-up-right");

        learnMore.appendChild(arrow);

        card.appendChild(learnMore);


        // Mouse interaction

        card.addEventListener("click", () => {

            openCategoryInformation(key, card);

        });


        // Keyboard interaction

        card.addEventListener("keydown", (event) => {

            if (
                event.key === "Enter" ||
                event.key === " "
            ) {

                event.preventDefault();

                openCategoryInformation(key, card);

            }

        });

    });


    // Render newly added Lucide icons

    if (window.lucide) {
        window.lucide.createIcons();
    }

})();