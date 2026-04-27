const initiateForm = document.getElementById("initiateForm");
const completeForm = document.getElementById("completeForm");
const callbackUrlInput = document.getElementById("callbackUrl");
const completeTokenInput = document.getElementById("completeToken");
const clearBtn = document.getElementById("clearBtn");
const verifyProtectedBtn = document.getElementById("verifyProtectedBtn");

const banner = document.getElementById("banner");
const logOutput = document.getElementById("logOutput");

const apiBaseUrlOutput = document.getElementById("apiBaseUrl");
const platformNameOutput = document.getElementById("platformName");
const platformKeyOutput = document.getElementById("platformKey");
const runtimeStatusOutput = document.getElementById("runtimeStatus");

const handshakeTokenOutput = document.getElementById("handshakeToken");
const handshakeExpiresAtOutput = document.getElementById("handshakeExpiresAt");
const handshakeExpiresInOutput = document.getElementById("handshakeExpiresIn");
const countdownOutput = document.getElementById("countdown");

const accessTokenOutput = document.getElementById("accessToken");
const refreshTokenOutput = document.getElementById("refreshToken");
const tokenTypeOutput = document.getElementById("tokenType");
const accessExpiresAtOutput = document.getElementById("accessExpiresAt");
const protectedStatusOutput = document.getElementById("protectedStatus");
const protectedOutput = document.getElementById("protectedOutput");

const uiState = {
  handshakeExpiresAt: null,
  timerId: null
};

function setBanner(message, type) {
  banner.textContent = message;
  banner.className = `banner ${type}`;
}

function formatTimestamp(timestamp) {
  if (!timestamp) return "-";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return date.toLocaleString();
}

function appendLog(title, payload) {
  const timestamp = new Date().toISOString();
  const text = `[${timestamp}] ${title}\n${JSON.stringify(payload, null, 2)}\n\n`;
  logOutput.textContent = text + logOutput.textContent;
}

async function readJsonResponse(response) {
  const raw = await response.text();
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch (error) {
    return { success: false, message: "Invalid JSON response", raw };
  }
}

function clearCountdown() {
  if (uiState.timerId) {
    window.clearInterval(uiState.timerId);
    uiState.timerId = null;
  }
  countdownOutput.textContent = "-";
  countdownOutput.classList.remove("expired");
}

function renderCountdown() {
  if (!uiState.handshakeExpiresAt) {
    clearCountdown();
    return;
  }

  const expiryMs = new Date(uiState.handshakeExpiresAt).getTime();
  if (Number.isNaN(expiryMs)) {
    countdownOutput.textContent = "Unknown";
    return;
  }

  const remainingMs = expiryMs - Date.now();
  if (remainingMs <= 0) {
    countdownOutput.textContent = "Expired";
    countdownOutput.classList.add("expired");
    return;
  }

  countdownOutput.classList.remove("expired");
  const seconds = Math.floor(remainingMs / 1000);
  const minutesPart = Math.floor(seconds / 60);
  const secondsPart = seconds % 60;
  countdownOutput.textContent = `${minutesPart}m ${secondsPart}s`;
}

function startCountdown(expiresAt) {
  clearCountdown();
  uiState.handshakeExpiresAt = expiresAt || null;
  if (!expiresAt) return;

  renderCountdown();
  uiState.timerId = window.setInterval(renderCountdown, 1000);
}

function resetOutputs() {
  handshakeTokenOutput.textContent = "-";
  handshakeExpiresAtOutput.textContent = "-";
  handshakeExpiresInOutput.textContent = "-";
  accessTokenOutput.textContent = "-";
  refreshTokenOutput.textContent = "-";
  tokenTypeOutput.textContent = "-";
  accessExpiresAtOutput.textContent = "-";
  protectedStatusOutput.textContent = "-";
  protectedOutput.textContent = "";
  completeTokenInput.value = "";
  clearCountdown();
}

async function loadState() {
  try {
    const response = await fetch("/api/state");
    const payload = await readJsonResponse(response);
    if (!response.ok || !payload.success) {
      setBanner(payload.message || "Failed to load initial configuration", "error");
      return;
    }

    const config = payload.data.config;
    const state = payload.data.runtime_state;

    apiBaseUrlOutput.textContent = config.api_base_url || "-";
    platformNameOutput.textContent = config.platform_name || "-";
    platformKeyOutput.textContent = config.platform_key || "-";
    runtimeStatusOutput.textContent = state.lastStatus || "idle";
    callbackUrlInput.value = config.default_callback_url || `${window.location.origin}/callback`;
    if (state.accessToken) accessTokenOutput.textContent = state.accessToken;
    if (state.refreshToken) refreshTokenOutput.textContent = state.refreshToken;
    if (state.tokenType) tokenTypeOutput.textContent = state.tokenType;
    if (state.accessTokenExpiresAt) accessExpiresAtOutput.textContent = formatTimestamp(state.accessTokenExpiresAt);
    if (state.handshakeToken) {
      handshakeTokenOutput.textContent = state.handshakeToken;
      completeTokenInput.value = state.handshakeToken;
    }
    if (state.handshakeExpiresAt) {
      handshakeExpiresAtOutput.textContent = formatTimestamp(state.handshakeExpiresAt);
      startCountdown(state.handshakeExpiresAt);
    }
  } catch (error) {
    setBanner(`Failed to load configuration: ${error.message}`, "error");
  }
}

initiateForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const callbackUrl = callbackUrlInput.value.trim();
  if (!callbackUrl) {
    setBanner("Callback URL is required", "error");
    return;
  }

  const requestPayload = {
    callback_url: callbackUrl
  };

  appendLog("Initiate request", requestPayload);
  setBanner("Initiating handshake...", "info");

  try {
    const response = await fetch("/api/initiate-handshake", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(requestPayload)
    });

    const payload = await readJsonResponse(response);
    appendLog("Initiate response", payload);

    runtimeStatusOutput.textContent = payload.success ? "handshake_initiated" : "initiate_failed";

    if (!response.ok || !payload.success || !payload.data) {
      setBanner(payload.message || "Handshake initiation failed", "error");
      return;
    }

    handshakeTokenOutput.textContent = payload.data.handshake_token || "-";
    handshakeExpiresAtOutput.textContent = formatTimestamp(payload.data.expires_at);
    handshakeExpiresInOutput.textContent = payload.data.expires_in_seconds
      ? `${payload.data.expires_in_seconds} seconds`
      : "-";
    completeTokenInput.value = payload.data.handshake_token || "";
    startCountdown(payload.data.expires_at);
    setBanner("Handshake token received. Complete before expiry.", "success");
  } catch (error) {
    setBanner(`Network error while initiating handshake: ${error.message}`, "error");
  }
});

completeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const token = completeTokenInput.value.trim();
  if (!token) {
    setBanner("Handshake token is required", "error");
    return;
  }

  if (uiState.handshakeExpiresAt && Date.now() > new Date(uiState.handshakeExpiresAt).getTime()) {
    setBanner("Handshake token appears expired. Initiate a new one first.", "error");
    return;
  }

  const requestPayload = {
    handshake_token: token
  };

  appendLog("Complete request", requestPayload);
  setBanner("Completing handshake...", "info");

  try {
    const response = await fetch("/api/complete-handshake", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(requestPayload)
    });

    const payload = await readJsonResponse(response);
    appendLog("Complete response", payload);
    runtimeStatusOutput.textContent = payload.success ? "authenticated" : "complete_failed";

    if (!response.ok || !payload.success || !payload.data) {
      setBanner(payload.message || "Handshake completion failed", "error");
      return;
    }

    accessTokenOutput.textContent = payload.data.access_token || "-";
    refreshTokenOutput.textContent = payload.data.refresh_token || "-";
    tokenTypeOutput.textContent = payload.data.token_type || "-";
    accessExpiresAtOutput.textContent = formatTimestamp(payload.data.expires_at);
    setBanner("Handshake completed successfully. Access token generated.", "success");
  } catch (error) {
    setBanner(`Network error while completing handshake: ${error.message}`, "error");
  }
});

verifyProtectedBtn.addEventListener("click", async () => {
  const accessToken = accessTokenOutput.textContent.trim();
  if (!accessToken || accessToken === "-") {
    setBanner("No access token available. Complete handshake first.", "error");
    return;
  }

  const requestMetadata = {
    endpoint: "/api/protected-resource",
    authorization: "Bearer [REDACTED]"
  };
  appendLog("Protected resource request", requestMetadata);
  setBanner("Verifying protected resource access...", "info");

  try {
    const response = await fetch("/api/protected-resource", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });
    const payload = await readJsonResponse(response);
    appendLog("Protected resource response", payload);

    if (!response.ok || !payload.success) {
      protectedStatusOutput.textContent = "Denied";
      protectedOutput.textContent = JSON.stringify(payload, null, 2);
      setBanner(payload.message || "Protected resource access denied", "error");
      return;
    }

    protectedStatusOutput.textContent = "Authorized";
    protectedOutput.textContent = JSON.stringify(payload.data, null, 2);
    setBanner("Protected resource access granted.", "success");
  } catch (error) {
    protectedStatusOutput.textContent = "Error";
    protectedOutput.textContent = error.message;
    setBanner(`Failed to verify protected resource: ${error.message}`, "error");
  }
});

clearBtn.addEventListener("click", () => {
  resetOutputs();
  logOutput.textContent = "";
  runtimeStatusOutput.textContent = "idle";
  setBanner("Cleared local state", "info");
});

loadState();
