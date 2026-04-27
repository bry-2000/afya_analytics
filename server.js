const http = require("http");
const { URL } = require("url");

const { ROOT_DIR, PORT, CONFIG, MIME_TYPES } = require("./lib/config");
const { runtimeState, updateRuntimeState, publicState } = require("./lib/state");
const { createLogger } = require("./lib/logger");
const { sendJson, sendHtml, readJsonBody } = require("./lib/http");
const { createAfyaClient } = require("./lib/afya-client");
const { serveStaticFile, callbackPage } = require("./lib/static");
const { parseBearerToken, isAccessTokenExpired } = require("./lib/auth");
const { createApiRouter } = require("./routes/api");

const { ensureLogDirectory, nextRequestId, log } = createLogger(CONFIG);
const { postToAfya } = createAfyaClient(CONFIG, log);

const handleApiRequest = createApiRouter({
  config: CONFIG,
  runtimeState,
  updateRuntimeState,
  publicState,
  readJsonBody,
  sendJson,
  postToAfya,
  parseBearerToken,
  isAccessTokenExpired,
  log
});

ensureLogDirectory();

const server = http.createServer(async (req, res) => {
  const requestId = nextRequestId();
  const startedAt = Date.now();
  res.setHeader("x-request-id", requestId);

  const origin = `http://${req.headers.host || `localhost:${PORT}`}`;
  const url = new URL(req.url, origin);
  const { pathname } = url;
  const requestContext = { requestId };

  log("info", "request_received", {
    request_id: requestId,
    method: req.method,
    path: pathname,
    query: Object.fromEntries(url.searchParams.entries()),
    remote_address: req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : null,
    user_agent: req.headers["user-agent"] || null
  });

  res.on("finish", () => {
    log("info", "request_completed", {
      request_id: requestId,
      method: req.method,
      path: pathname,
      status_code: res.statusCode,
      duration_ms: Date.now() - startedAt
    });
  });

  try {
    if (req.method === "GET" && pathname === "/health") {
      sendJson(res, 200, {
        success: true,
        message: "Service is healthy",
        now: new Date().toISOString()
      });
      return;
    }

    if (req.method === "GET" && pathname === "/callback") {
      sendHtml(res, 200, callbackPage());
      return;
    }

    if (pathname.startsWith("/api/")) {
      await handleApiRequest(req, res, pathname, requestContext);
      return;
    }

    if (req.method === "GET") {
      serveStaticFile(pathname, res, ROOT_DIR, MIME_TYPES, sendJson);
      return;
    }

    sendJson(res, 405, { success: false, message: "Method not allowed" });
  } catch (error) {
    log("error", "request_unhandled_error", {
      request_id: requestId,
      method: req.method,
      path: pathname,
      message: error.message,
      stack: error.stack
    });
    sendJson(res, 500, {
      success: false,
      message: "Internal server error",
      request_id: requestId
    });
  }
});

process.on("uncaughtException", (error) => {
  log("error", "process_uncaught_exception", {
    message: error.message,
    stack: error.stack
  });
});

process.on("unhandledRejection", (reason) => {
  log("error", "process_unhandled_rejection", {
    reason: String(reason)
  });
});

server.listen(PORT, () => {
  log("info", "server_started", {
    port: PORT,
    url: `http://localhost:${PORT}`,
    log_level: CONFIG.logLevel,
    log_to_file: CONFIG.logToFile,
    log_file_path: CONFIG.logToFile ? CONFIG.logFilePath : null,
    afya_api_base_url: CONFIG.apiBaseUrl,
    afya_platform_name: CONFIG.platformName,
    afya_platform_key: CONFIG.platformKey
  });
});
