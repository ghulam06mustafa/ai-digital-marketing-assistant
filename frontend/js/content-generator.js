
const API_URL = "http://127.0.0.1:8000";

let user = null;
let selectedCampaign = null;
let generatedContent = null;
let posterVariation = 0;

try {
    user = JSON.parse(localStorage.getItem("user"));
} catch (error) {
    localStorage.removeItem("user");
}

if (!user) {
    window.location.href = "login.html";
}

const urlParams = new URLSearchParams(window.location.search);
const campaignId = urlParams.get("campaign_id");

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function getUserId() {
    const id = Number(user?.id ?? user?.user_id ?? user?.userId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("Invalid user session. Please log in again.");
    }

    return id;
}

function getDisplayUserName() {
    return (
        user?.name ||
        user?.full_name ||
        user?.username ||
        user?.email ||
        "User"
    );
}

async function parseApiResponse(response) {
    const contentType = response.headers.get("content-type") || "";
    let data = {};

    try {
        data = contentType.includes("application/json")
            ? await response.json()
            : await response.text();
    } catch {
        data = {};
    }

    if (!response.ok) {
        let message = `Request failed (${response.status}).`;

        if (typeof data?.detail === "string") {
            message = data.detail;
        } else if (Array.isArray(data?.detail)) {
            message = data.detail
                .map(item => item?.msg || String(item))
                .join("; ");
        } else if (typeof data === "string" && data.trim()) {
            message = data;
        }

        throw new Error(message);
    }

    return data;
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleDateString();
}

function sanitizeFileName(value) {
    return String(value || "campaign")
        .replace(/[^a-z0-9]/gi, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase();
}

function setStatus(message, isError = false) {
    const element = document.getElementById("facebookPublishStatus");

    if (element) {
        element.textContent = message;
        element.style.color = isError ? "#dc2626" : "";
    }
}

// --------------------------------------------------
// PAGE INITIALIZATION
// --------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
    const topbarUser = document.getElementById("topbarUser");

    if (topbarUser) {
        topbarUser.textContent = getDisplayUserName();
    }

    if (!campaignId || !Number.isInteger(Number(campaignId)) ||
        Number(campaignId) <= 0) {
        showCampaignError(
            "No valid campaign selected. Return to Campaigns and select one."
        );
        return;
    }

    loadCampaign(campaignId);

    document.getElementById("contentGeneratorForm")
        ?.addEventListener("submit", generateMarketingPackage);

    document.getElementById("copyFacebookPostButton")
        ?.addEventListener("click", copyFacebookPost);

    document.getElementById("downloadPosterButton")
        ?.addEventListener("click", downloadPoster);

    document.getElementById("regeneratePosterButton")
        ?.addEventListener("click", regeneratePoster);

    document.getElementById("publishFacebookButton")
        ?.addEventListener("click", publishToFacebook);
});

// --------------------------------------------------
// LOAD CAMPAIGN
// --------------------------------------------------

async function loadCampaign(id) {
    const loading = document.getElementById("campaignLoading");

    try {
        const response = await fetch(`${API_URL}/campaigns/${id}`);
        const data = await parseApiResponse(response);

        if (Number(data.user_id) !== getUserId()) {
            throw new Error("This campaign does not belong to your account.");
        }

        selectedCampaign = data;

        const fields = {
            campaignName: data.campaign_name,
            productService: data.product_service,
            campaignPlatform: data.platform,
            campaignGoal: data.goal,
            targetAudience: data.target_audience,
            campaignBudget:
                data.budget != null
                    ? `PKR ${Number(data.budget).toLocaleString("en-PK")}`
                    : "-",
            startDate: formatDate(data.start_date),
            endDate: formatDate(data.end_date),
            campaignDescription:
                data.description || "No campaign description provided."
        };

        Object.entries(fields).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) element.textContent = value ?? "-";
        });

        loading?.classList.add("hidden");
        document.getElementById("campaignInfo")?.classList.remove("hidden");
        document.getElementById("generatorSection")?.classList.remove("hidden");

    } catch (error) {
        console.error("Campaign loading error:", error);
        showCampaignError(error.message || "Unable to load campaign.");
    }
}

// --------------------------------------------------
// GENERATE MARKETING PACKAGE
// --------------------------------------------------

async function generateMarketingPackage(event) {
    event.preventDefault();

    if (!selectedCampaign) {
        alert("Campaign information is not available.");
        return;
    }

    const button = document.getElementById("generateContentButton");
    const loading = document.getElementById("generationLoading");
    const additionalInfo =
        document.getElementById("additionalInfo")?.value.trim() || "";

    button.disabled = true;
    button.textContent = "Generating Marketing Package...";
    loading?.classList.remove("hidden");

    try {
        const userId = getUserId();

        const topic = `
Campaign Name: ${selectedCampaign.campaign_name}
Product / Service: ${selectedCampaign.product_service}
Platform: ${selectedCampaign.platform}
Goal: ${selectedCampaign.goal}
Target Audience: ${selectedCampaign.target_audience}
Budget: ${selectedCampaign.budget}
Start Date: ${selectedCampaign.start_date}
End Date: ${selectedCampaign.end_date}
Campaign Description: ${selectedCampaign.description || "Not provided"}
Additional Instructions: ${additionalInfo || "None"}
        `.trim();

        const response = await fetch(`${API_URL}/content/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                user_id: userId,
                platform: selectedCampaign.platform,
                content_type: "Facebook Marketing Package",
                topic
            })
        });

        const data = await parseApiResponse(response);

        const requiredFields = [
            "caption", "ad_copy", "hashtags", "seo_title",
            "meta_description", "call_to_action",
            "facebook_headline", "facebook_post",
            "facebook_description", "facebook_cta",
            "poster_headline", "poster_subheadline",
            "poster_body", "poster_cta",
            "poster_visual_direction", "poster_color_direction",
            "poster_layout"
        ];

        const missing = requiredFields.filter(
            field => typeof data[field] !== "string" || !data[field].trim()
        );

        if (
            missing.length ||
            !Array.isArray(data.facebook_benefits) ||
            data.facebook_benefits.length !== 4 ||
            data.facebook_benefits.some(
                item => typeof item !== "string" || !item.trim()
            )
        ) {
            throw new Error(
                "The AI returned an incomplete marketing package. Please generate again."
            );
        }

        generatedContent = data;

        renderGeneralContent(data);
        renderFacebookContent(data);
        renderPosterContent(data);

        document.getElementById("generalContentSection")
            ?.classList.remove("hidden");
        document.getElementById("facebookStudio")
            ?.classList.remove("hidden");
        document.getElementById("posterStudio")
            ?.classList.remove("hidden");
        document.getElementById("publishSection")
            ?.classList.remove("hidden");

        document.getElementById("generalContentSection")
            ?.scrollIntoView({ behavior: "smooth" });

    } catch (error) {
        console.error("Content generation error:", error);
        alert(error.message || "Unable to generate marketing content.");
    } finally {
        button.disabled = false;
        button.textContent = "✦ Generate Marketing Package";
        loading?.classList.add("hidden");
    }
}

// --------------------------------------------------
// GENERAL CONTENT
// --------------------------------------------------

function renderGeneralContent(data) {
    const fields = {
        captionOutput: data.caption,
        adCopyOutput: data.ad_copy,
        hashtagsOutput: data.hashtags,
        seoTitleOutput: data.seo_title,
        metaDescriptionOutput: data.meta_description,
        callToActionOutput: data.call_to_action
    };

    Object.entries(fields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value || "-";
    });
}

// --------------------------------------------------
// FACEBOOK PREVIEW
// --------------------------------------------------

function renderFacebookContent(data) {
    const fields = {
        facebookHeadline: data.facebook_headline,
        facebookPost: data.facebook_post,
        facebookDescription: data.facebook_description,
        facebookCTA: data.facebook_cta
    };

    Object.entries(fields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value || "-";
    });

    const benefits = document.getElementById("facebookBenefits");

    if (benefits) {
        benefits.replaceChildren();

        data.facebook_benefits.forEach(benefit => {
            const li = document.createElement("li");
            li.textContent = benefit;
            benefits.appendChild(li);
        });
    }

    const pageName = document.getElementById("facebookPageName");
    if (pageName) {
        pageName.textContent = selectedCampaign.campaign_name;
    }

    const previewText = document.getElementById("facebookPreviewText");
    if (previewText) {
        previewText.textContent = data.facebook_post;
    }

    const previewBanner = document.getElementById("facebookPreviewBanner");

    if (previewBanner) {
        previewBanner.innerHTML = `
            <strong>${escapeHtml(data.facebook_headline)}</strong>
            <span>${escapeHtml(selectedCampaign.product_service || "")}</span>
        `;
    }

    const reactionCount = document.getElementById("facebookReactionCount");
    if (reactionCount) reactionCount.textContent = "Preview";
}

// --------------------------------------------------
// POSTER
// --------------------------------------------------

function renderPosterContent(data) {
    const fields = {
        posterHeadline: data.poster_headline,
        posterSubheadline: data.poster_subheadline,
        posterBody: data.poster_body,
        posterCTA: data.poster_cta,
        posterVisualDirection: data.poster_visual_direction,
        posterColorDirection: data.poster_color_direction,
        posterLayout: data.poster_layout
    };

    Object.entries(fields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value || "-";
    });

    posterVariation = 0;
    drawPoster();
}

function drawPoster() {
    if (!generatedContent || !selectedCampaign) return;

    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    const backgrounds = ["#0f3d68", "#f4f7fb", "#101828", "#193b5c"];
    const textColors = ["#ffffff", "#172033", "#ffffff", "#ffffff"];

    const background = backgrounds[posterVariation];
    const textColor = textColors[posterVariation];

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = textColor;
    ctx.font = "bold 42px Arial";
    drawWrappedText(
        ctx,
        selectedCampaign.campaign_name,
        80, 110, 1040, 50, textColor
    );

    ctx.fillStyle = posterVariation === 1 ? "#2563eb" : "#60a5fa";
    ctx.fillRect(80, 150, 150, 8);

    ctx.font = "bold 82px Arial";
    drawWrappedText(
        ctx,
        generatedContent.poster_headline ||
            selectedCampaign.product_service,
        80, 330, 1040, 95, textColor
    );

    ctx.font = "38px Arial";
    drawWrappedText(
        ctx,
        generatedContent.poster_subheadline,
        80, 610, 1040, 55, textColor
    );

    ctx.font = "30px Arial";
    drawWrappedText(
        ctx,
        generatedContent.poster_body,
        80, 820, 1040, 48, textColor
    );

    ctx.fillStyle = posterVariation === 1 ? "#2563eb" : "#ffffff";
    ctx.fillRect(80, 1190, 1040, 130);

    ctx.fillStyle = posterVariation === 1 ? "#ffffff" : "#0f3d68";
    ctx.font = "bold 42px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
        generatedContent.poster_cta || "Learn More",
        width / 2,
        1270
    );
    ctx.textAlign = "left";

    ctx.fillStyle = textColor;
    ctx.font = "26px Arial";
    ctx.fillText(selectedCampaign.platform || "Facebook", 80, 1410);
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, color) {
    if (!text) return;

    ctx.fillStyle = color;

    const words = String(text).split(/\s+/);
    let line = "";

    for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;

        if (ctx.measureText(testLine).width > maxWidth && line) {
            ctx.fillText(line, x, y);
            line = word;
            y += lineHeight;
        } else {
            line = testLine;
        }
    }

    if (line) ctx.fillText(line, x, y);
}

function regeneratePoster() {
    if (!generatedContent) {
        alert("Generate the marketing package first.");
        return;
    }

    posterVariation = (posterVariation + 1) % 4;
    drawPoster();
}

function downloadPoster() {
    const canvas = document.getElementById("posterCanvas");

    if (!canvas || !generatedContent) {
        alert("Generate the marketing package first.");
        return;
    }

    const link = document.createElement("a");
    link.download =
        `${sanitizeFileName(selectedCampaign?.campaign_name)}-poster.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
}

// --------------------------------------------------
// COPY FACEBOOK POST
// --------------------------------------------------

async function copyFacebookPost() {
    const post = generatedContent?.facebook_post;

    if (!post) {
        alert("Generate the Facebook post first.");
        return;
    }

    try {
        await navigator.clipboard.writeText(post);
        alert("Facebook post copied to clipboard.");
    } catch (error) {
        console.error("Clipboard error:", error);
        alert("Unable to copy. Check browser clipboard permissions.");
    }
}

// --------------------------------------------------
// PUBLISH TO FACEBOOK PAGE
// Requires backend GET /meta/pages and POST /meta/publish
// --------------------------------------------------

async function publishToFacebook() {
    const button = document.getElementById("publishFacebookButton");

    if (!generatedContent?.facebook_post) {
        setStatus("Generate the Facebook post first.", true);
        return;
    }

    const connectionKey = localStorage.getItem("meta_connection_key");

    if (!connectionKey) {
        setStatus("Connect your Meta account from the dashboard first.", true);
        return;
    }

    if (!button) return;

    button.disabled = true;

    try {
        setStatus("Loading your Facebook Pages...");

        const pagesResponse = await fetch(
            `${API_URL}/meta/pages?connection_key=${encodeURIComponent(connectionKey)}`
        );

        const pagesData = await parseApiResponse(pagesResponse);
        const pages = pagesData.pages || [];

        if (!pages.length) {
            throw new Error(
                "No Facebook Pages found. Check Page access and Meta permissions."
            );
        }

        let pageId;

        if (pages.length === 1) {
            pageId = pages[0].id;
        } else {
            const pageList = pages
                .map(page => `${page.name} (ID: ${page.id})`)
                .join("\n");

            const choice = window.prompt(
                `Enter the ID of the Facebook Page to publish to:\n\n${pageList}`,
                pages[0].id
            );

            if (!choice) {
                setStatus("Publishing cancelled.");
                return;
            }

            pageId = choice.trim();
        }

        if (!pages.some(page => page.id === pageId)) {
            throw new Error("The selected Page ID is not in your available Pages.");
        }

        setStatus("Publishing post to Facebook...");

        const publishResponse = await fetch(`${API_URL}/meta/publish`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                connection_key: connectionKey,
                page_id: pageId,
                message: generatedContent.facebook_post
            })
        });

        const result = await parseApiResponse(publishResponse);

        setStatus(
            `Published successfully. Post ID: ${result.post_id || "created"}.`
        );

    } catch (error) {
        console.error("Facebook publishing error:", error);
        setStatus(error.message || "Facebook publishing failed.", true);
    } finally {
        button.disabled = false;
    }
}

// --------------------------------------------------
// CAMPAIGN ERROR
// --------------------------------------------------

function showCampaignError(message) {
    const loading = document.getElementById("campaignLoading");

    if (loading) {
        loading.classList.remove("hidden");
        loading.textContent = "";

        const heading = document.createElement("strong");
        heading.textContent = "Unable to load campaign";

        const messageElement = document.createElement("p");
        messageElement.textContent = message;

        const link = document.createElement("a");
        link.href = "campaigns.html";
        link.textContent = "Return to Campaigns";

        loading.append(heading, messageElement, link);
    }

    document.getElementById("campaignInfo")?.classList.add("hidden");
    document.getElementById("generatorSection")?.classList.add("hidden");
}
