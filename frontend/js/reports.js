
const API_URL = "http://127.0.0.1:8000";

const params = new URLSearchParams(window.location.search);
const campaignId = params.get("campaign_id");

const byId = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", () => {
    if (!campaignId || !Number.isInteger(Number(campaignId))) {
        window.location.href = "campaigns.html";
        return;
    }

    byId("generateReportButton")?.addEventListener(
        "click", generateReport
    );
    byId("retryReportButton")?.addEventListener(
        "click", generateReport
    );
    byId("printReportButton")?.addEventListener(
        "click", () => window.print()
    );
    byId("printReportButtonBottom")?.addEventListener(
        "click", () => window.print()
    );

    generateReport();
});

async function generateReport() {
    const button = byId("generateReportButton");

    hideError();
    showLoading();

    if (button) {
        button.disabled = true;
        button.textContent = "Generating Report...";
    }

    try {
        const response = await fetch(`${API_URL}/reports/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                campaign_id: Number(campaignId)
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                typeof data.detail === "string"
                    ? data.detail
                    : "Unable to generate the campaign report."
            );
        }

        displayReport(data);
        byId("reportContent")?.classList.remove("hidden");
    } catch (error) {
        showError(error.message || "Report generation failed.");
    } finally {
        hideLoading();

        if (button) {
            button.disabled = false;
            button.textContent = "↻ Regenerate Report";
        }
    }
}

function displayReport(report) {
    const campaign = report.campaign || {};
    const analytics = report.analytics || {};
    const prediction = report.prediction || {};
    const recommendations = report.recommendations || {};

    setText("campaignName", campaign.campaign_name);
    setText("platform", campaign.platform);
    setText("goal", campaign.goal);
    setText(
        "budget",
        campaign.budget != null
            ? `PKR ${Number(campaign.budget).toLocaleString()}`
            : "-"
    );
    setText("productService", campaign.product_service);
    setText("targetAudience", campaign.target_audience);
    setText("campaignStatus", campaign.status);

    setText("impressions", formatNumber(analytics.impressions));
    setText("clicks", formatNumber(analytics.clicks));
    setText("engagements", formatNumber(analytics.engagements));
    setText("conversions", formatNumber(analytics.conversions));
    setText("ctr", formatPercentage(analytics.ctr));
    setText(
        "engagementRate",
        formatPercentage(analytics.engagement_rate)
    );
    setText(
        "conversionRate",
        formatPercentage(analytics.conversion_rate)
    );

    setText(
        "successProbability",
        formatPercentage(prediction.success_probability)
    );
    setText("expectedPerformance", prediction.expected_performance);
    setText("riskLevel", prediction.risk_level);
    setText(
        "predictionRecommendation",
        prediction.recommendation
    );

    setText(
        "platformRecommendation",
        recommendations.platform_recommendation
    );
    setText(
        "audienceRecommendation",
        recommendations.audience_recommendation
    );
    setText(
        "contentRecommendation",
        recommendations.content_recommendation
    );
    setText(
        "budgetRecommendation",
        recommendations.budget_recommendation
    );
    setText(
        "timingRecommendation",
        recommendations.timing_recommendation
    );
    setText(
        "overallRecommendation",
        recommendations.overall_recommendation
    );

    displayGeneratedContent(report.generated_content || []);
}

function displayGeneratedContent(contents) {
    const container = byId("generatedContent");
    if (!container) return;

    container.replaceChildren();

    if (!contents.length) {
        container.textContent = "No generated content available.";
        return;
    }

    contents.forEach((item) => {
        const card = document.createElement("article");
        card.className = "generated-content-item";

        const heading = document.createElement("h3");
        heading.textContent = item.content_type || "Marketing Content";
        card.appendChild(heading);

        [
            ["Topic", item.topic],
            ["Caption", item.caption],
            ["Ad Copy", item.ad_copy],
            ["Hashtags", item.hashtags],
            ["SEO Title", item.seo_title],
            ["Meta Description", item.meta_description],
            ["Call to Action", item.call_to_action]
        ].forEach(([label, value]) => {
            if (!value) return;

            const section = document.createElement("p");
            const strong = document.createElement("strong");
            strong.textContent = `${label}: `;
            section.appendChild(strong);
            section.appendChild(document.createTextNode(String(value)));
            card.appendChild(section);
        });

        container.appendChild(card);
    });
}

function setText(id, value) {
    const element = byId(id);
    if (!element) return;

    element.textContent =
        value !== undefined && value !== null && String(value).trim()
            ? String(value)
            : "-";
}

function formatNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toLocaleString() : "0";
}

function formatPercentage(value) {
    const number = Number(value);
    return value !== undefined && value !== null &&
        Number.isFinite(number)
        ? `${number.toFixed(2)}%`
        : "0.00%";
}

function showLoading() {
    byId("reportLoading")?.classList.remove("hidden");
    byId("reportContent")?.classList.add("hidden");
}

function hideLoading() {
    byId("reportLoading")?.classList.add("hidden");
}

function showError(message) {
    byId("reportError")?.classList.remove("hidden");
    setText("reportErrorMessage", message);
}

function hideError() {
    byId("reportError")?.classList.add("hidden");
}
