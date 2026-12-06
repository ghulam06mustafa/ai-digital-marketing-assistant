const API_URL = "http://127.0.0.1:8000";

function getErrorMessage(result) {
  if (Array.isArray(result.detail)) {
    return result.detail.map((err) => err.msg).join(", ");
  }

  if (result.detail) {
    return result.detail;
  }

  return "Something went wrong";
}

function showMessage(elementId, message, type = "error") {
  const messageBox = document.getElementById(elementId);

  if (!messageBox) return;

  messageBox.textContent = message;
  messageBox.style.color = type === "success" ? "#16a34a" : "#dc2626";
}

/* If user is already logged in, don't show login/register */
if (
  localStorage.getItem("user") &&
  (window.location.pathname.includes("login.html") ||
    window.location.pathname.includes("register.html"))
) {
  window.location.href = "dashboard.html";
}

/* =========================
   REGISTER USER
========================= */

const registerForm = document.getElementById("registerForm");

if (registerForm) {
  registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const submitButton = registerForm.querySelector("button");
    submitButton.disabled = true;
    submitButton.textContent = "Creating Account...";

    const userData = {
      full_name: document.getElementById("fullName").value.trim(),
      email: document.getElementById("email").value.trim(),
      password: document.getElementById("password").value.trim(),
      business_name: document.getElementById("businessName").value.trim()
    };

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(userData)
      });

      const result = await response.json();

      if (!response.ok) {
        showMessage("registerMessage", getErrorMessage(result), "error");
        return;
      }

      showMessage(
        "registerMessage",
        "Registration successful. Redirecting to login...",
        "success"
      );

      setTimeout(() => {
        window.location.href = "login.html";
      }, 1200);

    } catch (error) {
      console.error(error);
      showMessage(
        "registerMessage",
        "Backend connection failed. Make sure FastAPI server is running.",
        "error"
      );
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Create Account";
    }
  });
}

/* =========================
   LOGIN USER
========================= */

const loginForm = document.getElementById("loginForm");

if (loginForm) {
  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const submitButton = loginForm.querySelector("button");
    submitButton.disabled = true;
    submitButton.textContent = "Logging in...";

    const loginData = {
      email: document.getElementById("loginEmail").value.trim(),
      password: document.getElementById("loginPassword").value.trim()
    };

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(loginData)
      });

      const result = await response.json();

      if (!response.ok) {
        showMessage("loginMessage", getErrorMessage(result), "error");
        return;
      }

      localStorage.setItem("user", JSON.stringify(result));

      showMessage("loginMessage", "Login successful. Redirecting...", "success");

      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 1000);

    } catch (error) {
      console.error(error);
      showMessage(
        "loginMessage",
        "Backend connection failed. Make sure FastAPI server is running.",
        "error"
      );
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Login";
    }
  });
}