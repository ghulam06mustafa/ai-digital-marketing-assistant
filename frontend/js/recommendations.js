const API_URL = "http://127.0.0.1:8000";


/* =========================
   GET CAMPAIGN ID
========================= */

const params =
    new URLSearchParams(
        window.location.search
    );

const campaignId =
    params.get("campaign_id");


/* =========================
   CHECK CAMPAIGN
========================= */

if (!campaignId) {

    window.location.href =
        "campaigns.html";
}


/* =========================
   BUTTON
========================= */

const recommendationButton =
    document.getElementById(
        "recommendationButton"
    );


if (recommendationButton) {

    recommendationButton.addEventListener(
        "click",
        generateRecommendations
    );
}


/* =========================
   GENERATE RECOMMENDATIONS
========================= */

async function generateRecommendations() {

    recommendationButton.disabled =
        true;

    recommendationButton.textContent =
        "Analyzing Campaign...";


    try {

        const response =
            await fetch(
                `${API_URL}/recommendations/generate`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        campaign_id:
                            Number(campaignId)
                    })
                }
            );


        const result =
            await response.json();


        console.log(
            "Recommendation response:",
            result
        );


        if (!response.ok) {

            alert(
                result.detail ||
                "Failed to generate recommendations."
            );

            return;
        }


        displayRecommendations(
            result
        );


    } catch (error) {

        console.error(
            "Recommendation error:",
            error
        );

        alert(
            "Cannot connect to the recommendation service."
        );


    } finally {

        recommendationButton.disabled =
            false;

        recommendationButton.textContent =
            "Generate Recommendations";
    }
}


/* =========================
   DISPLAY RECOMMENDATIONS
========================= */

function displayRecommendations(
    data
) {

    const results =
        document.getElementById(
            "recommendationResults"
        );


    if (results) {

        results.style.display =
            "block";
    }


    const platform =
        document.getElementById(
            "platformRecommendation"
        );

    const audience =
        document.getElementById(
            "audienceRecommendation"
        );

    const content =
        document.getElementById(
            "contentRecommendation"
        );

    const budget =
        document.getElementById(
            "budgetRecommendation"
        );

    const timing =
        document.getElementById(
            "timingRecommendation"
        );

    const overall =
        document.getElementById(
            "overallRecommendation"
        );


    if (platform) {

        platform.textContent =
            data.platform_recommendation ||
            "No platform recommendation available.";
    }


    if (audience) {

        audience.textContent =
            data.audience_recommendation ||
            "No audience recommendation available.";
    }


    if (content) {

        content.textContent =
            data.content_recommendation ||
            "No content recommendation available.";
    }


    if (budget) {

        budget.textContent =
            data.budget_recommendation ||
            "No budget recommendation available.";
    }


    if (timing) {

        timing.textContent =
            data.timing_recommendation ||
            "No timing recommendation available.";
    }


    if (overall) {

        overall.textContent =
            data.overall_recommendation ||
            "No overall recommendation available.";
    }
}