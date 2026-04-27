const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 8080);

const CONFIG = {
  apiBaseUrl: process.env.AFYA_API_BASE_URL || "https://staging.collabmed.net/api/external",
  platformName: process.env.AFYA_PLATFORM_NAME || "Test Platform v2",
  platformKey: process.env.AFYA_PLATFORM_KEY || "afya_2d00d74512953c933172ab924f5073fa",
  platformSecret:
    process.env.AFYA_PLATFORM_SECRET ||
    "e0502a5c052842cf19d0305455437b791d201761c88e2ad641680b2d5d356ba8",
  callbackUrl: process.env.AFYA_CALLBACK_URL || `http://localhost:${PORT}/callback`,
  requestTimeoutMs: Number(process.env.AFYA_TIMEOUT_MS || 15000),
  logLevel: (process.env.LOG_LEVEL || "info").toLowerCase(),
  logToFile: process.env.LOG_TO_FILE !== "false",
  logFilePath: process.env.LOG_FILE_PATH || path.join(ROOT_DIR, "logs", "server.log")
};

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8"
};

module.exports = {
  ROOT_DIR,
  PORT,
  CONFIG,
  MIME_TYPES
};
