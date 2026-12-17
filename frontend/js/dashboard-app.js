"use strict";

(() => {

    // =========================================
    // CONFIGURATION
    // =========================================

    const CATEGORIES = [
        { key: "performance", label: "Performance" },
        { key: "accessibility", label: "Accessibility" },
        { key: "seo", label: "SEO" },
        { key: "functionality", label: "Functionality" },
        { key: "responsiveness", label: "Responsiveness" },
        { key: "security", label: "Security" }
    ];

    const form = document.getElementById("websiteAuditForm");
    const websiteInput = document.getElementById("websiteUrl");
    const startButton = document.getElementById("startAuditButton");
    const auditHero = document.querySelector(".audit-hero");
    const historySection = document.getElementById("history");

    if (!form || !websiteInput || !startButton || !auditHero) {
        console.error("Dashboard elements could not be found.");
        return;
    }

    let currentHistoryPage = 1;
    let totalHistoryPages = 1;


    // =========================================
    // CREATE DASHBOARD ELEMENTS
    // =========================================

 // Create the audit status message
const auditMessage = document.createElement("p");

auditMessage.className = "audit-message";
auditMessage.id = "auditMessage";
auditMessage.setAttribute("role", "status");
auditMessage.setAttribute("aria-live", "polite");

form.insertAdjacentElement("afterend", auditMessage);


    // Results section
    const resultsSection = document.createElement("section");

    resultsSection.className = "dashboard-section audit-results-section";
    resultsSection.id = "auditResults";
    resultsSection.hidden = true;

  resultsSection.innerHTML = `
    <div id="launchReadyReportMount"></div>
`;

    auditHero.insertAdjacentElement("afterend", resultsSection);


    


    const auditNote = auditHero.querySelector(".audit-note");

    if (auditNote) {
        auditNote.textContent =
            "Your website will be assessed across six automated quality categories.";
    }


    // =========================================
    // AUDIT HISTORY ELEMENTS
    // =========================================

    const historyHeading =
        historySection?.querySelector(".section-heading");

    const emptyHistory =
        historySection?.querySelector(".empty-history");

    const historyList = document.createElement("div");
    historyList.className = "audit-history-list";

    const historyMessage = document.createElement("p");
    historyMessage.className = "history-message";
    historyMessage.setAttribute("role", "status");

    const historyPagination = document.createElement("div");

    historyPagination.style.display = "flex";
    historyPagination.style.justifyContent = "center";
    historyPagination.style.gap = "10px";
    historyPagination.style.marginTop = "18px";

    if (historySection && historyHeading) {

        historyHeading.insertAdjacentElement(
            "beforeend",
            createRefreshButton()
        );

        if (emptyHistory) {
            emptyHistory.insertAdjacentElement(
                "afterend",
                historyMessage
            );

            historyMessage.insertAdjacentElement(
                "afterend",
                historyList
            );

        } else {

            historyHeading.insertAdjacentElement(
                "afterend",
                historyMessage
            );

            historyMessage.insertAdjacentElement(
                "afterend",
                historyList
            );
        }

        historyList.insertAdjacentElement(
            "afterend",
            historyPagination
        );
    }


    function createRefreshButton() {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "history-refresh-button";
        button.id = "refreshHistoryButton";
        button.textContent = "Refresh";

        button.addEventListener("click", () => {
            loadAuditHistory(1);
        });

        return button;
    }


    // =========================================
    // API REQUEST HELPER
    // =========================================

    async function apiRequest(endpoint, options = {}) {

        const response = await fetch(endpoint, {
            ...options,
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            window.location.href = "login.html";
            throw new Error("Your session has expired. Please log in again.");
        }

        if (!response.ok) {
            throw new Error(
                data.message || "The request could not be completed."
            );
        }

        return data;
    }


    // =========================================
    // MESSAGE HANDLING
    // =========================================

    function showAuditMessage(message, type = "") {

        auditMessage.textContent = message;
        auditMessage.className = "audit-message";

        if (type) {
            auditMessage.classList.add(type);
        }
    }


    function setAuditLoading(isLoading) {

        startButton.disabled = isLoading;

        startButton.textContent = isLoading
            ? "Running audit..."
            : "Start Audit";
    }


    // =========================================
    // URL VALIDATION
    // =========================================

    function validateWebsiteUrl(value) {

        try {

            const url = new URL(value);

            if (!["http:", "https:"].includes(url.protocol)) {
                return false;
            }

            if (!url.hostname.includes(".")) {
                return false;
            }

            return true;

        } catch {
            return false;
        }
    }


    // =========================================
    // START WEBSITE AUDIT
    // =========================================

    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        const websiteUrl = websiteInput.value.trim();

        if (!validateWebsiteUrl(websiteUrl)) {

            showAuditMessage(
                "Please enter a valid HTTP or HTTPS website URL.",
                "error"
            );

            return;
        }

        setAuditLoading(true);

        showAuditMessage(
            "Assessment in progress. This may take a little time...",
            "loading"
        );

        try {

            const response = await apiRequest("/api/audits", {
                method: "POST",
                body: JSON.stringify({
                    url: websiteUrl
                })
            });

            if (!response.audit) {
                throw new Error("The server did not return an audit report.");
            }

            renderAuditResults(response.audit);

            showAuditMessage(
                response.message || "Website audit completed successfully.",
                "success"
            );

            await loadAuditHistory(1);

        } catch (error) {

            console.error("Website audit error:", error);

            showAuditMessage(
                error.message || "Unable to complete the website audit.",
                "error"
            );

        } finally {

            setAuditLoading(false);

        }

    });


    // =========================================
    // CATEGORY DATA
    // =========================================

    function getCategoryData(audit, category) {

        return audit.categories?.[category] || {};
    }


    function getCategoryScore(audit, category) {

        const scoreData =
            audit.scoring?.categoryScores?.[category];

        const categoryData =
            getCategoryData(audit, category);

        return scoreData?.score ?? categoryData.score ?? null;
    }


    // =========================================
    // GET CATEGORY FINDINGS
    // =========================================

    function getCategoryFindings(categoryData) {

        /*
         * IMPORTANT:
         * auditService.js already converts Axe violations
         * into the findings array.
         *
         * Therefore, use findings first.
         * Only use violations as a fallback when findings
         * are unavailable or empty.
         */

        if (
            Array.isArray(categoryData.findings) &&
            categoryData.findings.length > 0
        ) {
            return [...categoryData.findings];
        }

        if (Array.isArray(categoryData.violations)) {

            return categoryData.violations.map((violation) => ({
                ...violation,

                message:
                    violation.description ||
                    violation.help ||
                    "Accessibility violation detected.",

                severity: violation.impact || "medium",

                recommendation:
                    violation.help ||
                    "Review and resolve this accessibility violation."
            }));

        }

        return [];
    }


    // =========================================
    // GET ALL FINDINGS
    // =========================================

    function getAllFindings(audit) {

        const findings = [];

        CATEGORIES.forEach((category) => {

            const categoryData =
                getCategoryData(audit, category.key);

            getCategoryFindings(categoryData).forEach((finding) => {

                findings.push({
                    ...finding,
                    category: category.label
                });

            });

        });

        return findings;
    }


    // =========================================
    // SCORE LABEL
    // =========================================

    function getScoreLabel(score) {

        if (score === null || score === undefined) {
            return "Score unavailable";
        }

        if (score >= 90) return "Excellent";
        if (score >= 75) return "Good";
        if (score >= 50) return "Needs improvement";

        return "Critical improvements needed";
    }


    // =========================================
    // DATE FORMATTING
    // =========================================

    function formatDate(dateValue) {

        if (!dateValue) {
            return "Not available";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not available";
        }

        return date.toLocaleString();
    }


    // =========================================
    // RENDER AUDIT RESULTS
    // =========================================

    function renderAuditResults(audit) {

    const reportMount = document.getElementById(
        "launchReadyReportMount"
    );

    if (!reportMount) {
        throw new Error("The audit report container could not be found.");
    }

    if (
        !window.LaunchReadyReport ||
        typeof window.LaunchReadyReport.render !== "function"
    ) {
        throw new Error(
            "The detailed report renderer could not be loaded. Check dashboard.html."
        );
    }

    // Clear the previous report before displaying another one.
    reportMount.replaceChildren();

    // Render the detailed assessment report.
    window.LaunchReadyReport.render(reportMount, audit, {
        onClose: () => {
            resultsSection.hidden = true;
        }
    });

    // Display and scroll to the report.
    resultsSection.hidden = false;

    resultsSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    if (window.lucide) {
        window.lucide.createIcons();
    }
}


    // =========================================
    // RENDER CATEGORY SCORES
    // =========================================

    function renderCategoryScores(audit) {

        const grid =
            document.getElementById("categoryResultsGrid");

        grid.replaceChildren();

        CATEGORIES.forEach((category) => {

            const categoryData =
                getCategoryData(audit, category.key);

            const score =
                getCategoryScore(audit, category.key);

            const findings =
                getCategoryFindings(categoryData);

            const card = document.createElement("article");
            card.className = "category-result-card";

            const header = document.createElement("div");
            header.className = "category-result-header";

            const title = document.createElement("h4");
            title.textContent = category.label;

            const scoreElement = document.createElement("span");
            scoreElement.className = "category-score";

            scoreElement.textContent =
                score !== null ? `${score}/100` : "N/A";

            header.append(title, scoreElement);


            const track = document.createElement("div");
            track.className = "score-track";

            const fill = document.createElement("div");
            fill.className = "score-fill";

            const numericScore = Number(score);

            fill.style.width =
                score !== null && Number.isFinite(numericScore)
                    ? `${Math.min(100, Math.max(0, numericScore))}%`
                    : "0%";

            track.appendChild(fill);


            const meta = document.createElement("div");
            meta.className = "category-result-meta";

            const findingCount = document.createElement("span");

            findingCount.textContent =
                `${findings.length} finding(s)`;

            const weight = document.createElement("strong");

            const weightValue =
                audit.scoring?.categoryScores?.[category.key]?.weight;

            weight.textContent =
                weightValue !== undefined
                    ? `${weightValue}% weight`
                    : "";

            meta.append(findingCount, weight);

            card.append(header, track, meta);

            grid.appendChild(card);

        });

    }


    // =========================================
    // FINDING SEVERITY
    // =========================================

    function normalizeSeverity(severity) {

        const value = String(severity || "low").toLowerCase();

        if (value === "critical") return "critical";

        if (
            value === "high" ||
            value === "serious"
        ) {
            return "high";
        }

        if (
            value === "medium" ||
            value === "moderate"
        ) {
            return "medium";
        }

        return "low";
    }


    // =========================================
    // RENDER FINDINGS
    // =========================================

    function renderFindings(findings) {

        const findingsList =
            document.getElementById("findingsList");

        findingsList.replaceChildren();

        if (findings.length === 0) {

            const empty = document.createElement("div");
            empty.className = "findings-empty";

            const message = document.createElement("p");

            message.textContent =
                "No automated findings were reported by the completed assessment modules.";

            empty.appendChild(message);

            findingsList.appendChild(empty);

            return;
        }


        const priority = {
            critical: 1,
            high: 2,
            medium: 3,
            low: 4
        };

        const sortedFindings = [...findings].sort((a, b) => {

            const first =
                normalizeSeverity(a.severity || a.impact);

            const second =
                normalizeSeverity(b.severity || b.impact);

            return priority[first] - priority[second];

        });


        sortedFindings.forEach((finding) => {

            const severity = normalizeSeverity(
                finding.severity || finding.impact
            );

            const item = document.createElement("article");

            item.className = `finding-item ${severity}`;


            const header = document.createElement("div");
            header.className = "finding-header";

            const title = document.createElement("h4");

            title.textContent =
                finding.message ||
                finding.description ||
                finding.help ||
                finding.id ||
                "Issue detected";


            const badge = document.createElement("span");

            badge.className = `finding-severity ${severity}`;
            badge.textContent = severity;

            header.append(title, badge);


            const category = document.createElement("p");

            category.className = "finding-description";

            category.textContent =
                `Category: ${finding.category || "Website assessment"}`;

            item.append(header, category);


            if (finding.recommendation || finding.help) {

                const recommendation = document.createElement("div");

                recommendation.className = "finding-recommendation";

                const label = document.createElement("strong");
                label.textContent = "Recommendation: ";

                const text = document.createElement("span");

                text.textContent =
                    finding.recommendation || finding.help;

                recommendation.append(label, text);

                item.appendChild(recommendation);

            }


            if (finding.details?.helpUrl || finding.helpUrl) {

                const helpLink = document.createElement("a");

                helpLink.href =
                    finding.details?.helpUrl || finding.helpUrl;

                helpLink.target = "_blank";
                helpLink.rel = "noopener noreferrer";
                helpLink.textContent = "Read guidance";
                helpLink.style.display = "inline-block";
                helpLink.style.marginTop = "10px";
                helpLink.style.fontSize = "11px";

                item.appendChild(helpLink);

            }

            findingsList.appendChild(item);

        });

    }


    // =========================================
    // LOAD AUDIT HISTORY
    // =========================================

    async function loadAuditHistory(page = 1) {

        if (!historySection) return;

        const refreshButton =
            document.getElementById("refreshHistoryButton");

        historyMessage.textContent = "Loading audit history...";

        if (refreshButton) {
            refreshButton.disabled = true;
        }

        try {

            const data = await apiRequest(
                `/api/audits?page=${page}&limit=10`
            );

            const audits = Array.isArray(data.audits)
                ? data.audits
                : [];

            currentHistoryPage =
                data.pagination?.currentPage || page;

            totalHistoryPages =
                data.pagination?.totalPages || 1;

            renderAuditHistory(audits);

            renderHistoryPagination();

            historyMessage.textContent = audits.length
                ? `${data.pagination?.totalAudits ?? audits.length} audit(s) found.`
                : "";

        } catch (error) {

            console.error("Audit history error:", error);

            historyMessage.textContent =
                error.message || "Unable to load audit history.";

        } finally {

            if (refreshButton) {
                refreshButton.disabled = false;
            }

        }

    }


    // =========================================
    // RENDER AUDIT HISTORY
    // =========================================

    function renderAuditHistory(audits) {

        historyList.replaceChildren();

        if (emptyHistory) {
            emptyHistory.hidden = audits.length > 0;
        }

        if (audits.length === 0) {
            historyList.hidden = true;
            return;
        }

        historyList.hidden = false;

        audits.forEach((audit) => {

            const item = document.createElement("article");
            item.className = "history-item";


            const info = document.createElement("div");
            info.className = "history-item-info";


            const title = document.createElement("h4");

            title.textContent =
                audit.requestedUrl ||
                audit.finalUrl ||
                "Unknown website";

            title.style.overflowWrap = "anywhere";


            const date = document.createElement("p");

            date.textContent = formatDate(audit.createdAt);


            const status = document.createElement("span");

            const auditStatus = String(
                audit.status || "completed"
            ).toLowerCase();

            status.className =
                `history-status ${auditStatus}`;

            status.textContent = auditStatus;


            info.append(title, date, status);


            const actions = document.createElement("div");

            actions.className = "history-item-actions";


            const score = document.createElement("strong");

            score.className = "history-item-score";

            const scoreValue =
                audit.overallScore ??
                audit.scoring?.overallScore;

            score.textContent =
                scoreValue !== undefined && scoreValue !== null
                    ? `${scoreValue}/100`
                    : "N/A";


            const viewButton = document.createElement("button");

            viewButton.type = "button";
            viewButton.className = "history-view-button";
            viewButton.textContent = "View report";

            viewButton.dataset.auditId =
                audit._id || audit.id || "";

            actions.append(score, viewButton);

            item.append(info, actions);

            historyList.appendChild(item);

        });

    }


    // =========================================
    // HISTORY PAGINATION
    // =========================================

    function renderHistoryPagination() {

        historyPagination.replaceChildren();

        if (totalHistoryPages <= 1) {
            return;
        }

        const previousButton = document.createElement("button");

        previousButton.type = "button";
        previousButton.className = "history-refresh-button";
        previousButton.textContent = "Previous";
        previousButton.disabled = currentHistoryPage <= 1;

        previousButton.addEventListener("click", () => {
            loadAuditHistory(currentHistoryPage - 1);
        });


        const pageLabel = document.createElement("span");

        pageLabel.textContent =
            `Page ${currentHistoryPage} of ${totalHistoryPages}`;

        pageLabel.style.fontSize = "12px";
        pageLabel.style.alignSelf = "center";


        const nextButton = document.createElement("button");

        nextButton.type = "button";
        nextButton.className = "history-refresh-button";
        nextButton.textContent = "Next";
        nextButton.disabled =
            currentHistoryPage >= totalHistoryPages;

        nextButton.addEventListener("click", () => {
            loadAuditHistory(currentHistoryPage + 1);
        });


        historyPagination.append(
            previousButton,
            pageLabel,
            nextButton
        );

    }


    // =========================================
    // OPEN PREVIOUS AUDIT REPORT
    // =========================================

    historyList.addEventListener("click", async (event) => {

        const button = event.target.closest("[data-audit-id]");

        if (!button) return;

        const auditId = button.dataset.auditId;

        if (!auditId) return;

        button.disabled = true;
        button.textContent = "Loading...";

        try {

            const data = await apiRequest(
                `/api/audits/${encodeURIComponent(auditId)}`
            );

            if (!data.audit) {
                throw new Error("The audit report could not be found.");
            }

            renderAuditResults(data.audit);

        } catch (error) {

            console.error("Unable to open audit:", error);

            historyMessage.textContent =
                error.message || "Unable to open this report.";

        } finally {

            button.disabled = false;
            button.textContent = "View report";

        }

    });


    // =========================================
    // INITIALISE DASHBOARD
    // =========================================

    startButton.disabled = false;

    loadAuditHistory(1);

})();