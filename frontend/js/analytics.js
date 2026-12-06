
const API_URL = "http://127.0.0.1:8000";

const params = new URLSearchParams(window.location.search);
const campaignId = params.get("campaign_id");

/* =========================================
   HELPERS
========================================= */

async function readResponse(response) {
    const text = await response.text();

    try {
        return text ? JSON.parse(text) : {};
    } catch {
        return { detail: text };
    }
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
}

function formatNumber(value) {
    return (Number(value) || 0).toLocaleString();
}

function formatRate(value) {
    return `${(Number(value) || 0).toFixed(2)}%`;
}

function formatCompactNumber(value) {
    return Number(value).toLocaleString("en-US", {
        notation: "compact",
        maximumFractionDigits: 1
    });
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function calculateRates(data) {
    const impressions = Number(data.impressions) || 0;
    const clicks = Number(data.clicks) || 0;
    const engagements = Number(data.engagements) || 0;
    const conversions = Number(data.conversions) || 0;

    return {
        ...data,
        impressions,
        clicks,
        engagements,
        conversions,
        ctr: data.ctr != null
            ? Number(data.ctr)
            : impressions ? clicks / impressions * 100 : 0,
        engagement_rate: data.engagement_rate != null
            ? Number(data.engagement_rate)
            : impressions ? engagements / impressions * 100 : 0,
        conversion_rate: data.conversion_rate != null
            ? Number(data.conversion_rate)
            : impressions ? conversions / impressions * 100 : 0
    };
}

/* =========================================
   CAMPAIGN VALIDATION
========================================= */

if (!campaignId || !Number.isFinite(Number(campaignId))) {
    window.location.href = "campaigns.html";
}

/* =========================================
   LOAD SAVED ANALYTICS
========================================= */

async function loadAnalytics() {
    try {
        const response = await fetch(
            `${API_URL}/analytics/campaign/${encodeURIComponent(campaignId)}`
        );

        const data = await readResponse(response);

        if (response.status === 404) {
            displayAnalytics({
                impressions: 0,
                clicks: 0,
                engagements: 0,
                conversions: 0
            });

            setText("analyticsMessage", "No saved analytics data yet.");
            return;
        }

        if (!response.ok) {
            throw new Error(
                typeof data.detail === "string"
                    ? data.detail
                    : "Failed to load analytics."
            );
        }

        displayAnalytics(data);
        setText("analyticsMessage", "Saved campaign analytics loaded.");
    } catch (error) {
        console.error("Analytics loading error:", error);
        setText(
            "analyticsMessage",
            "Could not load saved analytics. Check that the backend is running."
        );

        renderAnalyticsChart(null);
    }
}

/* =========================================
   DISPLAY SAVED ANALYTICS
========================================= */

function displayAnalytics(rawData) {
    const data = calculateRates(rawData);

    setText("totalImpressions", formatNumber(data.impressions));
    setText("totalClicks", formatNumber(data.clicks));
    setText("totalEngagements", formatNumber(data.engagements));
    setText("totalConversions", formatNumber(data.conversions));

    setText("ctr", formatRate(data.ctr));
    setText("engagementRate", formatRate(data.engagement_rate));
    setText("conversionRate", formatRate(data.conversion_rate));

    generateInsight(data);
    renderAnalyticsChart(data);
}

/* =========================================
   PERFORMANCE CHART
   Uses actual saved metrics only.
========================================= */

function renderAnalyticsChart(data) {
    const container = document.getElementById("analyticsPerformanceChart");
    if (!container) return;

    if (!data) {
        container.innerHTML = `
            <div class="analytics-chart-empty">
                <div>
                    <strong>Chart unavailable</strong>
                    Saved campaign metrics could not be loaded.
                </div>
            </div>
        `;
        return;
    }

    const metrics = [
        {
            label: "Impressions",
            value: Number(data.impressions) || 0,
            color: "#3474f6"
        },
        {
            label: "Clicks",
            value: Number(data.clicks) || 0,
            color: "#10b981"
        },
        {
            label: "Engagements",
            value: Number(data.engagements) || 0,
            color: "#8b5cf6"
        },
        {
            label: "Conversions",
            value: Number(data.conversions) || 0,
            color: "#f59e0b"
        }
    ];

    const maxValue = Math.max(...metrics.map(metric => metric.value));

    if (maxValue === 0) {
        container.innerHTML = `
            <div class="analytics-chart-empty">
                <div>
                    <strong>No performance data yet</strong>
                    Save campaign metrics using the form above to display the chart.
                </div>
            </div>
        `;
        return;
    }

    const width = 900;
    const height = 330;
    const left = 78;
    const right = 28;
    const top = 28;
    const bottom = 70;

    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const slotWidth = plotWidth / metrics.length;
    const barWidth = Math.min(100, slotWidth * 0.48);

    const gridLines = Array.from({ length: 5 }, (_, index) => {
        const fraction = index / 4;
        const y = top + fraction * plotHeight;
        const value = maxValue * (1 - fraction);

        return `
            <line
                class="chart-grid-line"
                x1="${left}"
                y1="${y}"
                x2="${width - right}"
                y2="${y}"
            ></line>
            <text
                class="chart-axis-label"
                x="${left - 12}"
                y="${y + 4}"
                text-anchor="end"
            >${formatCompactNumber(value)}</text>
        `;
    }).join("");

    const bars = metrics.map((metric, index) => {
        const barHeight = (metric.value / maxValue) * plotHeight;
        const x = left + index * slotWidth + (slotWidth - barWidth) / 2;
        const y = top + plotHeight - barHeight;
        const labelY = height - bottom + 25;
        const valueY = Math.max(top + 13, y - 9);

        return `
            <rect
                x="${x}"
                y="${y}"
                width="${barWidth}"
                height="${barHeight}"
                rx="7"
                fill="${metric.color}"
            >
                <title>${metric.label}: ${formatNumber(metric.value)}</title>
            </rect>

            <text
                class="chart-axis-label chart-value-label"
                x="${x + barWidth / 2}"
                y="${valueY}"
                text-anchor="middle"
            >${formatCompactNumber(metric.value)}</text>

            <text
                class="chart-axis-label"
                x="${x + barWidth / 2}"
                y="${labelY}"
                text-anchor="middle"
            >${metric.label}</text>
        `;
    }).join("");

    container.innerHTML = `
        <svg
            viewBox="0 0 ${width} ${height}"
            role="img"
            aria-label="Campaign metrics bar chart comparing impressions, clicks, engagements and conversions"
        >
            ${gridLines}
            ${bars}
        </svg>
    `;
}

/* =========================================
   SAVE MANUAL ANALYTICS
========================================= */

const analyticsForm = document.getElementById("analyticsForm");

if (analyticsForm) {
    analyticsForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!campaignId || !Number.isFinite(Number(campaignId))) {
            alert("A valid campaign ID is required.");
            return;
        }

        const impressions = Number(
            document.getElementById("impressions")?.value
        );
        const clicks = Number(
            document.getElementById("clicks")?.value
        );
        const engagements = Number(
            document.getElementById("engagements")?.value
        );
        const conversions = Number(
            document.getElementById("conversions")?.value
        );

        if (
            ![impressions, clicks, engagements, conversions].every(
                value => Number.isFinite(value) && value >= 0
            )
        ) {
            alert("Please enter valid, non-negative metrics.");
            return;
        }

        if (
            clicks > impressions ||
            engagements > impressions ||
            conversions > impressions
        ) {
            alert(
                "Clicks, engagements, and conversions cannot exceed impressions."
            );
            return;
        }

        const analyticsData = {
            campaign_id: Number(campaignId),
            impressions,
            clicks,
            engagements,
            conversions
        };

        const submitButton = analyticsForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Saving...";
        }

        try {
            const response = await fetch(`${API_URL}/analytics/create`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(analyticsData)
            });

            const result = await readResponse(response);

            if (!response.ok) {
                throw new Error(
                    typeof result.detail === "string"
                        ? result.detail
                        : "Failed to save analytics."
                );
            }

            displayAnalytics(result);

            setText(
                "analyticsMessage",
                "Campaign performance saved successfully."
            );

            alert("Performance data saved successfully.");
        } catch (error) {
            console.error("Analytics save error:", error);
            setText("analyticsMessage", error.message || "Could not save analytics.");
            alert(error.message || "Could not save analytics.");
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Update Analytics";
            }
        }
    });
}

/* =========================================
   META INSIGHTS
========================================= */

async function loadMetaInsights() {
    const connectionKey = localStorage.getItem("meta_connection_key");
    const adAccountId = localStorage.getItem("meta_ad_account_id");

    if (!connectionKey || !adAccountId) {
        setText(
            "metaAnalyticsMessage",
            "Connect Meta and select an ad account to view Meta insights."
        );
        renderMetaInsights([]);
        return;
    }

    setText("metaAnalyticsMessage", "Loading Meta insights...");

    try {
        const query = new URLSearchParams({
            connection_key: connectionKey,
            ad_account_id: adAccountId,
            date_preset: "last_30d"
        });

        const response = await fetch(
            `${API_URL}/meta/insights?${query.toString()}`
        );

        const result = await readResponse(response);

        if (!response.ok) {
            throw new Error(
                typeof result.detail === "string"
                    ? result.detail
                    : "Could not retrieve Meta insights."
            );
        }

        const insights = Array.isArray(result)
            ? result
            : Array.isArray(result.data)
                ? result.data
                : Array.isArray(result.insights)
                    ? result.insights
                    : [];

        renderMetaInsights(insights);

        setText(
            "metaAnalyticsMessage",
            `Meta insights loaded for the last 30 days: ${insights.length} campaign records.`
        );
    } catch (error) {
        console.error("Meta insights error:", error);
        setText(
            "metaAnalyticsMessage",
            error.message || "Could not retrieve Meta insights."
        );

        renderMetaInsights([]);
    }
}

function renderMetaInsights(insights) {
    const tableBody = document.getElementById("metaInsightsBody");
    if (!tableBody) return;

    if (!insights.length) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No Meta insights available for this period.</td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = insights.map(item => {
        const impressions = Number(item.impressions) || 0;
        const clicks = Number(item.clicks) || 0;
        const spend = Number(item.spend) || 0;

        const ctr = item.ctr != null
            ? Number(item.ctr)
            : impressions
                ? clicks / impressions * 100
                : 0;

        const conversions = item.conversions != null
            ? Number(item.conversions)
            : extractConversions(item.actions);

        return `
            <tr>
                <td>${escapeHtml(item.campaign_name || item.campaign_id || "Campaign")}</td>
                <td>${formatNumber(impressions)}</td>
                <td>${formatNumber(clicks)}</td>
                <td>${formatRate(ctr)}</td>
                <td>${spend.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                })}</td>
                <td>${formatNumber(conversions)}</td>
            </tr>
        `;
    }).join("");
}

function extractConversions(actions) {
    if (!Array.isArray(actions)) return 0;

    const conversionTypes = [
        "purchase",
        "lead",
        "complete_registration",
        "offsite_conversion"
    ];

    return actions.reduce((total, action) => {
        const type = String(action.action_type || "").toLowerCase();

        if (conversionTypes.some(item => type.includes(item))) {
            return total + (Number(action.value) || 0);
        }

        return total;
    }, 0);
}

/* =========================================
   CAMPAIGN PERFORMANCE INSIGHT
========================================= */

function generateInsight(data) {
    const insight = document.getElementById("analyticsInsight");
    if (!insight) return;

    const ctr = Number(data.ctr) || 0;
    const engagementRate = Number(data.engagement_rate) || 0;
    const conversionRate = Number(data.conversion_rate) || 0;

    if (
        !data.impressions &&
        !data.clicks &&
        !data.engagements &&
        !data.conversions
    ) {
        insight.textContent =
            "No saved performance metrics are available yet. Update campaign performance to receive insights.";
        return;
    }

    let message = "";

    message += ctr >= 5
        ? "Click-through performance is strong. "
        : "Consider improving the ad headline, creative, and audience targeting. ";

    message += engagementRate >= 10
        ? "Audience engagement is strong. "
        : "Improve content to encourage audience interaction. ";

    message += conversionRate >= 2
        ? "The conversion rate is promising."
        : "Review the offer, landing page, and call-to-action to improve conversions.";

    insight.textContent = message;
}

/* =========================================
   INITIALIZE PAGE
========================================= */

document.addEventListener("DOMContentLoaded", async function () {
    if (!campaignId || !Number.isFinite(Number(campaignId))) return;

    await loadAnalytics();
    await loadMetaInsights();
});
