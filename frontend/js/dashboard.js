
const API_URL = "http://127.0.0.1:8000";

/* =========================
   GET LOGGED-IN USER
========================= */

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

/* =========================
   SAFE TEXT
========================= */

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

/* =========================
   FORMAT CURRENCY
========================= */

function formatCurrency(amount) {
    const value = Number(amount) || 0;

    return "PKR " + value.toLocaleString("en-PK", {
        maximumFractionDigits: 0
    });
}

/* =========================
   FORMAT DATE
========================= */

function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

/* =========================
   LOAD USER INFORMATION
========================= */

function loadUserInformation() {
    const user = getLoggedInUser();

    if (!user) return null;

    const name =
        user.full_name ||
        user.name ||
        user.username ||
        "User";

    setText("welcomeName", name.split(" ")[0]);
    setText("userName", name);

    const avatar = document.getElementById("userAvatar");

    if (avatar) {
        const initials = name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(part => part.charAt(0))
            .join("")
            .toUpperCase();

        avatar.textContent = initials || "U";
    }

    setText(
        "currentDate",
        new Date().toLocaleDateString("en-GB", {
            weekday: "long",
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
    );

    return user;
}

/* =========================
   META ACCOUNT CONNECTION
========================= */

function setupMetaConnection() {
    const button = document.getElementById("connectMetaBtn");

    if (!button) return;

    let popup = null;
    let connectionTimeout = null;

    function getUserId() {
        const user = getLoggedInUser();

        return user ? (user.id ?? user.user_id) : null;
    }

    async function checkMetaConnection(userId) {
        const response = await fetch(
            `${API_URL}/meta/connection?user_id=${encodeURIComponent(userId)}`
        );

        if (!response.ok) return false;

        const data = await response.json();

        if (data.connected && data.connection_key) {
            localStorage.setItem(
                "meta_connection_key",
                data.connection_key
            );

            button.textContent = "Meta Account Connected";
            return true;
        }

        localStorage.removeItem("meta_connection_key");
        return false;
    }

    // Restore the connection status from the backend.
    async function restoreConnectionStatus() {
        const user = (() => {
            try {
                return JSON.parse(localStorage.getItem("user") || "null");
            } catch {
                return null;
            }
        })();

        const userId = user?.id ?? user?.user_id;

        if (!userId) {
            button.textContent = "Connect Meta Account";
            return;
        }

        try {
            const connected = await checkMetaConnection(userId);

            if (!connected) {
                button.textContent = "Connect Meta Account";
            }
        } catch (error) {
            console.error("Could not check Meta connection:", error);
            button.textContent = localStorage.getItem("meta_connection_key")
                ? "Meta Account Connected"
                : "Connect Meta Account";
        }
    }

    button.addEventListener("click", async function () {
        const userId = getUserId();

        if (!userId) {
            alert("Please log in again before connecting Meta.");
            return;
        }

        button.disabled = true;
        button.textContent = "Checking connection...";

        try {
            const connected = await checkMetaConnection(userId);

            if (connected) {
                button.disabled = false;
                alert("Your Meta account is already connected.");
                return;
            }
        } catch (error) {
            console.error("Meta connection check failed:", error);
        }

        const connectUrl =
            `${API_URL}/meta/connect?user_id=${encodeURIComponent(userId)}`;

        popup = window.open(
            connectUrl,
            "MetaAuthorization",
            "width=650,height=750,resizable=yes,scrollbars=yes"
        );

        if (!popup) {
            button.disabled = false;
            button.textContent = "Connect Meta Account";
            alert("Popup blocked. Allow popups for this page and try again.");
            return;
        }

        button.textContent = "Connecting to Meta...";

        function handleMetaMessage(event) {
            // Accept messages only from this backend and the opened popup.
            if (event.origin !== new URL(API_URL).origin) return;
            if (event.source !== popup) return;

            const data = event.data;

            if (
                !data ||
                data.type !== "META_CONNECTED" ||
                typeof data.connectionKey !== "string" ||
                !data.connectionKey
            ) {
                return;
            }

            clearTimeout(connectionTimeout);
            window.removeEventListener("message", handleMetaMessage);

            localStorage.setItem(
                "meta_connection_key",
                data.connectionKey
            );

            button.disabled = false;
            button.textContent = "Meta Account Connected";

            alert(
                "Meta connected successfully. Open Campaigns to select your ad account."
            );
        }

        window.addEventListener("message", handleMetaMessage);

        connectionTimeout = setTimeout(() => {
            window.removeEventListener("message", handleMetaMessage);
            button.disabled = false;
            button.textContent = "Connect Meta Account";

            if (popup && !popup.closed) {
                popup.close();
            }
        }, 120000);
    });

    restoreConnectionStatus();
}

/* =========================
   LOAD DASHBOARD CAMPAIGNS
========================= */

async function loadDashboardData() {
    const user = loadUserInformation();

    if (!user) return;

    const userId = user.user_id ?? user.id;

    if (!userId) {
        console.error("User ID not found in stored user data.");
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/campaigns/user/${encodeURIComponent(userId)}`
        );

        const responseText = await response.text();
        let data;

        try {
            data = JSON.parse(responseText);
        } catch {
            data = responseText;
        }

        if (!response.ok) {
            console.error("Dashboard campaign request failed:", data);
            return;
        }

        const campaigns = Array.isArray(data) ? data : [];
        updateDashboard(campaigns);
    } catch (error) {
        console.error("Dashboard loading error:", error);
    }
}

/* =========================
   UPDATE DASHBOARD
========================= */

function updateDashboard(campaigns) {
    const total = campaigns.length;

    setText("totalCampaigns", total);
    setText("statusTotal", total);
    setText("dashboardTotal", total);

    const active = campaigns.filter(
        campaign => normalizeStatus(campaign.status) === "active"
    ).length;

    const completed = campaigns.filter(
        campaign => normalizeStatus(campaign.status) === "completed"
    ).length;

    const paused = campaigns.filter(
        campaign => normalizeStatus(campaign.status) === "paused"
    ).length;

    const draft = campaigns.filter(
        campaign => normalizeStatus(campaign.status) === "draft"
    ).length;

    setText("activeCampaigns", active);
    setText("completedCampaigns", completed);
    setText("pausedCampaigns", paused);
    setText("draftCampaigns", draft);

    const totalBudget = campaigns.reduce(
        (sum, campaign) => sum + (Number(campaign.budget) || 0),
        0
    );

    setText("totalSpend", formatCurrency(totalBudget));

    // These remain zero until real analytics data is connected.
    setText("totalClicks", 0);
    setText("totalConversions", 0);

    renderRecentCampaigns(campaigns);
}

/* =========================
   NORMALIZE STATUS
========================= */

function normalizeStatus(status) {
    return String(status || "").trim().toLowerCase();
}

/* =========================
   RECENT CAMPAIGNS
========================= */

function renderRecentCampaigns(campaigns) {
    const container = document.getElementById("recentCampaigns");

    if (!container) return;

    if (!campaigns || campaigns.length === 0) {
        container.innerHTML = `
            <div class="campaign-empty">
                <div class="empty-icon">▤</div>
                <strong>No campaigns yet</strong>
                <span>Create your first campaign to see it here.</span>
            </div>
        `;
        return;
    }

    const recentCampaigns = [...campaigns]
        .sort((a, b) => {
            const dateA = new Date(a.created_at || a.start_date || 0);
            const dateB = new Date(b.created_at || b.start_date || 0);
            return dateB - dateA;
        })
        .slice(0, 5);

    container.innerHTML = recentCampaigns.map(campaign => {
        const status = campaign.status || "Draft";
        const statusClass = getStatusClass(status);

        return `
            <div class="recent-campaign-row">
                <div class="campaign-main">
                    <div class="campaign-icon">
                        ${getPlatformIcon(campaign.platform)}
                    </div>
                    <div>
                        <strong>
                            ${escapeHtml(
                                campaign.campaign_name || "Unnamed Campaign"
                            )}
                        </strong>
                        <small>
                            ${escapeHtml(
                                campaign.goal || "Marketing campaign"
                            )}
                        </small>
                    </div>
                </div>

                <div class="campaign-platform">
                    ${escapeHtml(campaign.platform || "—")}
                </div>

                <div>
                    <span class="campaign-status ${statusClass}">
                        ${escapeHtml(status)}
                    </span>
                </div>

                <div class="campaign-budget">
                    ${formatCurrency(campaign.budget)}
                </div>
            </div>
        `;
    }).join("");
}

/* =========================
   STATUS CLASS
========================= */

function getStatusClass(status) {
    switch (normalizeStatus(status)) {
        case "active":
            return "status-active";
        case "completed":
            return "status-completed";
        case "paused":
            return "status-paused";
        case "draft":
            return "status-draft";
        default:
            return "status-draft";
    }
}

/* =========================
   PLATFORM ICON
========================= */

function getPlatformIcon(platform) {
    const value = normalizeStatus(platform);

    if (value.includes("facebook")) return "f";
    if (value.includes("instagram")) return "◎";
    if (value.includes("linkedin")) return "in";
    if (value.includes("google")) return "G";
    if (value.includes("youtube")) return "▶";

    return "✦";
}

/* =========================
   ESCAPE HTML
========================= */

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* =========================
   START
========================= */

document.addEventListener("DOMContentLoaded", function () {
    loadDashboardData();
    setupMetaConnection();
});
