
const API_URL = "http://127.0.0.1:8000";

/* =========================================================
   USER AND RESPONSE HELPERS
========================================================= */

function getLoggedInUser() {
    const storedUser = localStorage.getItem("user");

    if (!storedUser) {
        window.location.href = "login.html";
        return null;
    }

    try {
        return JSON.parse(storedUser);
    } catch (error) {
        console.error("Invalid user data:", error);
        localStorage.removeItem("user");
        window.location.href = "login.html";
        return null;
    }
}

function getUserId() {
    const user = getLoggedInUser();
    return user ? (user.user_id ?? user.id) : null;
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function readResponse(response) {
    const text = await response.text();

    try {
        return text ? JSON.parse(text) : {};
    } catch {
        return { detail: text };
    }
}

function getErrorMessage(data, fallback) {
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.message === "string") return data.message;

    if (Array.isArray(data?.detail)) {
        return data.detail
            .map(item => item.msg || JSON.stringify(item))
            .join("\n");
    }

    return fallback;
}

function formatBudget(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "PKR 0";

    return `PKR ${amount.toLocaleString("en-PK", {
        maximumFractionDigits: 2
    })}`;
}

function normalizeStatus(status) {
    const value = String(status || "Unknown").trim();
    const normalized = value.toLowerCase();

    let className = "badge-neutral";

    if (["active", "published"].includes(normalized)) {
        className = "badge-success";
    } else if (["paused", "inactive"].includes(normalized)) {
        className = "badge-warning";
    } else if (["completed", "archived"].includes(normalized)) {
        className = "badge-info";
    } else if (["draft"].includes(normalized)) {
        className = "badge-neutral";
    } else if (["error", "failed", "rejected"].includes(normalized)) {
        className = "badge-danger";
    }

    return `
        <span class="badge ${className}">
            ${escapeHtml(value)}
        </span>
    `;
}

function normalizePlatform(platform) {
    const value = String(platform || "").trim();

    if (!value) return "Unknown";

    const normalized = value.toLowerCase().replace(/[_-]+/g, " ");

    if (normalized === "facebook instagram" ||
        normalized === "facebook + instagram" ||
        normalized === "facebook and instagram") {
        return "Facebook + Instagram";
    }

    if (normalized === "facebook") return "Facebook";
    if (normalized === "instagram") return "Instagram";
    if (normalized === "unknown") return "Unknown";

    return value;
}

function renderPlatform(platform, isMeta) {
    const value = normalizePlatform(platform);
    const normalized = value.toLowerCase();

    let className = "platform-unknown";

    if (normalized === "facebook") {
        className = "platform-facebook";
    } else if (normalized === "instagram") {
        className = "platform-instagram";
    } else if (normalized === "facebook + instagram") {
        className = "platform-meta";
    } else if (normalized !== "unknown") {
        className = "platform-other";
    }

    return `
        <span class="platform-badge ${className}">
            ${escapeHtml(value)}
        </span>
        ${isMeta ? '<small class="campaign-source">Meta Ads</small>' : ""}
    `;
}

/* =========================================================
   CREATE LOCAL CAMPAIGN
========================================================= */

const createCampaignForm = document.getElementById("createCampaignForm");

if (createCampaignForm) {
    createCampaignForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const userId = getUserId();
        if (!userId) return;

        const submitButton = document.getElementById("saveCampaignButton");

        const campaignData = {
            user_id: Number(userId),
            campaign_name:
                document.getElementById("campaignName")?.value.trim() || "",
            product_service:
                document.getElementById("productService")?.value.trim() || "",
            platform: document.getElementById("platform")?.value || "",
            goal: document.getElementById("goal")?.value || "",
            target_audience:
                document.getElementById("targetAudience")?.value.trim() || "",
            budget: Number(document.getElementById("budget")?.value || 0),
            start_date: document.getElementById("startDate")?.value || null,
            end_date: document.getElementById("endDate")?.value || null,
            description:
                document.getElementById("description")?.value.trim() || ""
        };

        if (!campaignData.campaign_name || !campaignData.product_service) {
            alert("Please enter the campaign name and product/service.");
            return;
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Saving Campaign...";
        }

        try {
            const response = await fetch(`${API_URL}/campaigns/create`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(campaignData)
            });

            const result = await readResponse(response);

            if (!response.ok) {
                alert(getErrorMessage(result, "Campaign creation failed."));
                return;
            }

            alert("Campaign created successfully!");
            window.location.href = "campaigns.html";
        } catch (error) {
            console.error("Campaign creation error:", error);
            alert("Could not connect to the backend.");
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Save Campaign";
            }
        }
    });
}

/* =========================================================
   META CONNECTION HELPERS
========================================================= */

function getMetaConnectionKey() {
    return localStorage.getItem("meta_connection_key");
}

async function checkMetaConnection() {
    const userId = getUserId();
    if (!userId) return null;

    const response = await fetch(
        `${API_URL}/meta/connection?user_id=${encodeURIComponent(userId)}`
    );

    const result = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(result, "Could not check Meta connection.")
        );
    }

    if (result.connected && result.connection_key) {
        localStorage.setItem("meta_connection_key", result.connection_key);
        return result.connection_key;
    }

    localStorage.removeItem("meta_connection_key");
    return null;
}

function getSelectedAdAccount() {
    return localStorage.getItem("meta_ad_account_id") || "";
}

/* =========================================================
   META CONTROLS
========================================================= */

function ensureMetaControls() {
    let controls = document.getElementById("metaCampaignControls");
    if (controls) return controls;

    const tableBody = document.getElementById("campaignTableBody");
    if (!tableBody) return null;

    const table = tableBody.closest("table");

    controls = document.createElement("div");
    controls.id = "metaCampaignControls";
    controls.className = "meta-campaign-controls";

    controls.innerHTML = `
        <div class="meta-controls-heading">
            <strong>Connected Meta Ads</strong>
            <span>Choose an ad account to view its campaigns.</span>
        </div>

        <div class="meta-controls-actions">
            <label for="metaAdAccountSelect">Ad account</label>

            <select id="metaAdAccountSelect">
                <option value="">Loading ad accounts...</option>
            </select>

            <button
                type="button"
                id="refreshMetaCampaignsBtn"
                class="btn btn-outline"
            >
                Refresh
            </button>
        </div>

        <span id="metaCampaignMessage" role="status"></span>
    `;

    if (table) {
        table.parentNode.insertBefore(controls, table);
    } else {
        tableBody.parentNode.insertBefore(controls, tableBody);
    }

    return controls;
}

function setMetaMessage(message) {
    const element = document.getElementById("metaCampaignMessage");
    if (element) element.textContent = message;
}

/* =========================================================
   LOAD META AD ACCOUNTS
========================================================= */

async function loadMetaAdAccounts() {
    const select = document.getElementById("metaAdAccountSelect");
    if (!select) return [];

    const connectionKey = await checkMetaConnection();

    if (!connectionKey) {
        select.innerHTML =
            '<option value="">Connect Meta account first</option>';

        setMetaMessage("Meta account is not connected.");
        return [];
    }

    select.innerHTML = '<option value="">Loading ad accounts...</option>';

    const response = await fetch(
        `${API_URL}/meta/ad-accounts?connection_key=${encodeURIComponent(connectionKey)}`
    );

    const result = await readResponse(response);

    if (!response.ok) {
        select.innerHTML =
            '<option value="">Could not load ad accounts</option>';

        throw new Error(
            getErrorMessage(result, "Could not load Meta ad accounts.")
        );
    }

    const accounts = Array.isArray(result)
        ? result
        : Array.isArray(result.data)
            ? result.data
            : Array.isArray(result.ad_accounts)
                ? result.ad_accounts
                : [];

    if (!accounts.length) {
        select.innerHTML =
            '<option value="">No ad accounts found</option>';

        setMetaMessage("No Meta ad accounts were returned.");
        return [];
    }

    select.innerHTML = `
        <option value="">Select an ad account</option>
        ${accounts.map(account => {
            const id = account.id ||
                (account.account_id ? `act_${account.account_id}` : "");

            const name = account.name || account.account_id || id;

            return `
                <option value="${escapeHtml(id)}">
                    ${escapeHtml(name)} (${escapeHtml(id)})
                </option>
            `;
        }).join("")}
    `;

    const savedAccount = getSelectedAdAccount();

    const matchingAccount = accounts.find(account => {
        const id = account.id ||
            (account.account_id ? `act_${account.account_id}` : "");

        return id === savedAccount;
    });

    if (matchingAccount) {
        select.value = savedAccount;
    } else if (accounts.length === 1) {
        const account = accounts[0];

        select.value = account.id ||
            (account.account_id ? `act_${account.account_id}` : "");

        if (select.value) {
            localStorage.setItem("meta_ad_account_id", select.value);
        }
    }

    return accounts;
}

/* =========================================================
   LOAD LOCAL CAMPAIGNS
========================================================= */

async function loadLocalCampaigns(userId) {
    const response = await fetch(
        `${API_URL}/campaigns/user/${encodeURIComponent(userId)}`
    );

    const result = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(result, "Failed to load local campaigns.")
        );
    }

    const campaigns = Array.isArray(result) ? result : [];

    return campaigns.map(campaign => ({
        ...campaign,
        source: "local"
    }));
}

/* =========================================================
   LOAD META CAMPAIGNS
========================================================= */

async function loadMetaCampaigns() {
    const connectionKey = getMetaConnectionKey();
    const adAccountId = getSelectedAdAccount();

    if (!connectionKey || !adAccountId) return [];

    const url =
        `${API_URL}/meta/campaigns` +
        `?connection_key=${encodeURIComponent(connectionKey)}` +
        `&ad_account_id=${encodeURIComponent(adAccountId)}`;

    const response = await fetch(url);
    const result = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(result, "Could not load Meta campaigns.")
        );
    }

    const campaigns = Array.isArray(result)
        ? result
        : Array.isArray(result.data)
            ? result.data
            : Array.isArray(result.campaigns)
                ? result.campaigns
                : [];

    return campaigns.map(campaign => {
        let budget = Number(campaign.budget);

        if (!Number.isFinite(budget)) {
            const rawBudget = campaign.daily_budget ??
                campaign.lifetime_budget ?? 0;

            budget = Number(rawBudget) / 100;
        }

        return {
            ...campaign,
            source: "meta",
            meta_campaign_id: campaign.id || campaign.meta_campaign_id,
            campaign_name:
                campaign.name || campaign.campaign_name || "Unnamed Meta Campaign",
            platform: normalizePlatform(campaign.platform),
            goal: campaign.objective || campaign.goal || "Advertising",
            budget: Number.isFinite(budget) ? budget : 0,
            status: campaign.effective_status ||
                campaign.status || "Unknown"
        };
    });
}

/* =========================================================
   CAMPAIGN STATISTICS
========================================================= */

function updateCampaignStats(campaigns) {
    const setIfPresent = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    setIfPresent("totalCampaigns", campaigns.length);

    setIfPresent(
        "activeCampaigns",
        campaigns.filter(c =>
            String(c.status || "").toLowerCase() === "active"
        ).length
    );

    setIfPresent(
        "completedCampaigns",
        campaigns.filter(c =>
            String(c.status || "").toLowerCase() === "completed"
        ).length
    );

    setIfPresent(
        "draftCampaigns",
        campaigns.filter(c =>
            String(c.status || "").toLowerCase() === "draft"
        ).length
    );
}

/* =========================================================
   RENDER CAMPAIGNS
========================================================= */

function renderCampaignRow(campaign) {
    const isMeta = campaign.source === "meta";
    const campaignId = isMeta
        ? campaign.meta_campaign_id
        : campaign.id;

    const safeId = escapeHtml(campaignId);
    const encodedId = encodeURIComponent(String(campaignId ?? ""));

    const campaignName = escapeHtml(
        campaign.campaign_name || campaign.name || "Unnamed Campaign"
    );

    let actions;

    if (isMeta) {
        actions = `
            <div class="campaign-actions">
                <button
                    type="button"
                    class="btn btn-primary import-meta-btn"
                    data-meta-id="${safeId}"
                >
                    Import to Workspace
                </button>
            </div>
        `;
    } else {
        actions = `
            <div class="campaign-actions">
                <a class="btn btn-primary"
                   href="content-generator.html?campaign_id=${encodedId}">
                    Content
                </a>

                <a class="btn btn-outline"
                   href="analytics.html?campaign_id=${encodedId}">
                    Analytics
                </a>

                <a class="btn btn-primary"
                   href="prediction.html?campaign_id=${encodedId}">
                    Prediction
                </a>

                <a class="btn btn-outline"
                   href="recommendations.html?campaign_id=${encodedId}">
                    Recommendations
                </a>

                <a class="btn btn-primary"
                   href="reports.html?campaign_id=${encodedId}">
                    Report
                </a>

                <button
                    type="button"
                    class="btn btn-danger delete-campaign-btn"
                    data-campaign-id="${safeId}"
                    data-campaign-name="${campaignName}"
                >
                    Delete
                </button>
            </div>
        `;
    }

    return `
        <tr data-source="${isMeta ? "meta" : "local"}">
            <td>
                <div class="campaign-name-cell">
                    <strong>${campaignName}</strong>
                    ${isMeta
                        ? '<small class="campaign-source">Imported from Meta</small>'
                        : '<small class="campaign-source">Workspace campaign</small>'}
                </div>
            </td>

            <td>${renderPlatform(campaign.platform, isMeta)}</td>

            <td>${escapeHtml(campaign.goal || campaign.objective || "-")}</td>

            <td>${formatBudget(campaign.budget)}</td>

            <td>${normalizeStatus(campaign.status)}</td>

            <td>${actions}</td>
        </tr>
    `;
}

/* =========================================================
   LOAD AND DISPLAY ALL CAMPAIGNS
========================================================= */

async function loadCampaigns() {
    const tableBody = document.getElementById("campaignTableBody");
    if (!tableBody) return;

    const userId = getUserId();
    if (!userId) return;

    ensureMetaControls();

    tableBody.innerHTML = `
        <tr>
            <td colspan="6" class="loading-row">
                <div class="loading-content">
                    <span class="loading-spinner"></span>
                    Loading campaigns...
                </div>
            </td>
        </tr>
    `;

    let localCampaigns = [];
    let metaCampaigns = [];

    try {
        localCampaigns = await loadLocalCampaigns(userId);
    } catch (error) {
        console.error("Local campaigns error:", error);
        setMetaMessage("Local campaigns could not be loaded.");
    }

    if (getMetaConnectionKey() && getSelectedAdAccount()) {
        try {
            metaCampaigns = await loadMetaCampaigns();
        } catch (error) {
            console.error("Meta campaigns error:", error);
            setMetaMessage(error.message);
        }
    }

    const campaigns = [...localCampaigns, ...metaCampaigns];
    updateCampaignStats(campaigns);

    if (!campaigns.length) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <strong>No campaigns found</strong>
                    <p>Create a workspace campaign or connect your Meta account.</p>
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = campaigns.map(renderCampaignRow).join("");

    // Reapply the current search after refreshing or importing.
    const search = document.getElementById("campaignSearch");

    if (search && search.value.trim()) {
        filterCampaignRows(search.value);
    }
}

/* =========================================================
   IMPORT META CAMPAIGN INTO WORKSPACE
========================================================= */

async function importMetaCampaign(metaCampaignId, button) {
    const userId = getUserId();
    const connectionKey = getMetaConnectionKey();
    const adAccountId = getSelectedAdAccount();

    if (!userId) return;

    if (!connectionKey) {
        alert("Connect your Meta account first.");
        return;
    }

    if (!adAccountId) {
        alert("Select a Meta ad account first.");
        return;
    }

    if (button) {
        button.disabled = true;
        button.textContent = "Importing...";
    }

    try {
        const url =
            `${API_URL}/meta/campaigns/${encodeURIComponent(metaCampaignId)}/import` +
            `?user_id=${encodeURIComponent(userId)}` +
            `&connection_key=${encodeURIComponent(connectionKey)}` +
            `&ad_account_id=${encodeURIComponent(adAccountId)}`;

        const response = await fetch(url, { method: "POST" });
        const result = await readResponse(response);

        if (!response.ok) {
            throw new Error(
                getErrorMessage(result, "Failed to import Meta campaign.")
            );
        }

        alert(result.message || "Campaign imported successfully.");
        await loadCampaigns();
    } catch (error) {
        console.error("Meta campaign import error:", error);
        alert(error.message || "Could not import Meta campaign.");
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Import to Workspace";
        }
    }
}

/* =========================================================
   DELETE LOCAL CAMPAIGN
   Meta campaigns are deliberately excluded from this action.
========================================================= */

async function deleteLocalCampaign(campaignId, campaignName, button) {
    const userId = getUserId();
    if (!userId) return;

    const confirmed = window.confirm(
        `Delete "${campaignName}" from your workspace?\n\n` +
        "This action cannot be undone. It will not delete the campaign from Meta."
    );

    if (!confirmed) return;

    if (button) {
        button.disabled = true;
        button.textContent = "Deleting...";
    }

    try {
        /*
         * The backend must provide this DELETE endpoint and verify that
         * the campaign belongs to the supplied user before deleting it.
         */
        const response = await fetch(
            `${API_URL}/campaigns/${encodeURIComponent(campaignId)}` +
            `?user_id=${encodeURIComponent(userId)}`,
            { method: "DELETE" }
        );

        const result = await readResponse(response);

        if (!response.ok) {
            throw new Error(
                getErrorMessage(result, "Failed to delete campaign.")
            );
        }

        alert(result.message || "Campaign deleted successfully.");
        await loadCampaigns();
    } catch (error) {
        console.error("Campaign deletion error:", error);
        alert(
            error.message ||
            "Could not delete the campaign. Please check the backend."
        );

        if (button) {
            button.disabled = false;
            button.textContent = "Delete";
        }
    }
}

/* =========================================================
   SEARCH
========================================================= */

function filterCampaignRows(query) {
    const tableBody = document.getElementById("campaignTableBody");
    if (!tableBody) return;

    const searchTerm = String(query || "").toLowerCase().trim();

    tableBody.querySelectorAll("tr").forEach(row => {
        if (!row.cells.length || row.cells.length < 6) return;

        row.style.display = row.textContent.toLowerCase().includes(searchTerm)
            ? ""
            : "none";
    });
}

/* =========================================================
   EVENT HANDLERS
========================================================= */

document.addEventListener("click", function (event) {
    const importButton = event.target.closest(".import-meta-btn");

    if (importButton) {
        const metaCampaignId = importButton.dataset.metaId;

        if (metaCampaignId) {
            importMetaCampaign(metaCampaignId, importButton);
        }

        return;
    }

    const deleteButton = event.target.closest(".delete-campaign-btn");

    if (deleteButton) {
        const campaignId = deleteButton.dataset.campaignId;
        const campaignName = deleteButton.dataset.campaignName || "this campaign";

        if (campaignId) {
            deleteLocalCampaign(campaignId, campaignName, deleteButton);
        }

        return;
    }

    if (event.target.id === "refreshMetaCampaignsBtn") {
        const button = event.target;
        button.disabled = true;
        setMetaMessage("Refreshing Meta campaigns...");

        (async () => {
            try {
                await loadMetaAdAccounts();
                await loadCampaigns();
                setMetaMessage("Campaign list refreshed.");
            } catch (error) {
                console.error("Meta refresh error:", error);
                setMetaMessage(
                    error.message || "Could not refresh Meta campaigns."
                );
            } finally {
                button.disabled = false;
            }
        })();
    }
});

document.addEventListener("change", async function (event) {
    if (event.target.id !== "metaAdAccountSelect") return;

    const adAccountId = event.target.value;

    if (adAccountId) {
        localStorage.setItem("meta_ad_account_id", adAccountId);
    } else {
        localStorage.removeItem("meta_ad_account_id");
    }

    await loadCampaigns();
});

/* =========================================================
   INITIALIZE
========================================================= */

document.addEventListener("DOMContentLoaded", async function () {
    const user = getLoggedInUser();
    if (!user) return;

    const userName = document.getElementById("userName");
    const userAvatar = document.getElementById("userAvatar");

    const displayName =
        user.full_name || user.name || user.username || "User";

    if (userName) userName.textContent = displayName;

    if (userAvatar) {
        userAvatar.textContent = displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(part => part[0].toUpperCase())
            .join("");
    }

    ensureMetaControls();

    try {
        await loadMetaAdAccounts();
    } catch (error) {
        console.error("Meta setup error:", error);
        setMetaMessage(error.message || "Meta account setup failed.");
    }

    await loadCampaigns();

    const search = document.getElementById("campaignSearch");

    if (search) {
        search.addEventListener("input", function () {
            filterCampaignRows(this.value);
        });
    }
});
