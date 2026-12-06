
const API_URL = "http://127.0.0.1:8000";

const params = new URLSearchParams(window.location.search);
const campaignId = params.get("campaign_id");

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent =
            value !== null && value !== undefined && value !== ""
                ? value
                : "N/A";
    }
}

function formatCurrency(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) {
        return "N/A";
    }

    return new Intl.NumberFormat("en-PK", {
        style: "currency",
        currency: "PKR",
        maximumFractionDigits: 2
    }).format(amount);
}

function showMessage(message, isError = false) {
    const element = document.getElementById("predictionMessage");

    if (!element) {
        return;
    }

    element.textContent = message;
    element.style.color = isError ? "#dc3545" : "";
}

async function readResponse(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const detail =
            typeof data.detail === "string"
                ? data.detail
                : "Unable to generate the campaign prediction.";

        throw new Error(detail);
    }

    return data;
}

if (
    !campaignId ||
    !Number.isInteger(Number(campaignId)) ||
    Number(campaignId) <= 0
) {
    window.location.href = "campaigns.html";
} else {
    const predictButton = document.getElementById("predictButton");

    if (predictButton) {
        predictButton.addEventListener("click", predictCampaign);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    const resultSection = document.getElementById("predictionResult");

    if (resultSection) {
        resultSection.style.display = "none";
    }

    showMessage("");
});

async function predictCampaign() {
    const button = document.getElementById("predictButton");

    try {
        if (button) {
            button.disabled = true;
            button.textContent = "Generating Prediction...";
        }

        showMessage("Analyzing campaign details...");

        const response = await fetch(`${API_URL}/prediction/predict`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                campaign_id: Number(campaignId)
            })
        });

        const data = await readResponse(response);

        displayPrediction(data);

        showMessage("Prediction generated successfully.");
    } catch (error) {
        console.error("Prediction error:", error);

        showMessage(
            error.message ||
                "Could not generate the prediction. Please try again.",
            true
        );
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Predict Campaign Success";
        }
    }
}

function displayPrediction(data) {
    const resultSection = document.getElementById("predictionResult");

    if (resultSection) {
        resultSection.style.display = "block";
    }

    const probability = Math.min(
        100,
        Math.max(0, Number(data.success_probability) || 0)
    );

    setText("successProbability", `${probability.toFixed(2)}%`);
    setText("expectedPerformance", data.expected_performance);
    setText("riskLevel", data.risk_level);
    setText("predictionRecommendation", data.recommendation);

    setText("campaignName", data.campaign_name);
    setText("productService", data.product_service);
    setText("platform", data.platform);
    setText("campaignGoal", data.goal);
    setText("targetAudience", data.target_audience);
    setText("campaignBudget", formatCurrency(data.budget));
    setText("campaignDuration", `${data.duration} days`);

    let interpretation;

    if (probability >= 70) {
        interpretation =
            "The campaign has a high predicted success probability.";
    } else if (probability >= 40) {
        interpretation =
            "The campaign has a moderate predicted success probability.";
    } else {
        interpretation =
            "The campaign has a low predicted success probability.";
    }

    setText("predictionInterpretation", interpretation);

    const progress = document.getElementById("predictionProgress");

    if (progress) {
        progress.style.width = `${probability}%`;
        progress.setAttribute("aria-valuenow", String(probability));
    }
}
