const fs = require("fs");
const path = require("path");

const LOG_LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

const SENSITIVE_FIELDS = new Set([
  "platform_secret",
  "access_token",
  "refresh_token",
  "handshake_token",
  "authorization"
]);

let requestSequence = 0;

function createLogger(config) {
  function nextRequestId() {
    requestSequence += 1;
    return `req-${Date.now().toString(36)}-${requestSequence.toString(36)}`;
  }

  function maskSecret(value) {
    if (typeof value !== "string") return "[REDACTED]";
    if (value.length <= 8) return "[REDACTED]";
    return `${value.slice(0, 4)}...${value.slice(-4)} (len:${value.length})`;
  }

  function sanitizeForLogs(data, key = "") {
    if (data === null || data === undefined) return data;

    if (typeof data === "string" && SENSITIVE_FIELDS.has(String(key).toLowerCase())) {
      return maskSecret(data);
    }

    if (Array.isArray(data)) {
      return data.map((item) => sanitizeForLogs(item, key));
    }

    if (typeof data === "object") {
      const sanitized = {};
      for (const [objectKey, value] of Object.entries(data)) {
        sanitized[objectKey] = sanitizeForLogs(value, objectKey);
      }
      return sanitized;
    }

    return data;
  }

  function ensureLogDirectory() {
    if (!config.logToFile) return;
    const directory = path.dirname(config.logFilePath);
    if (!fs.existsSync(directory)) {
      fs.mkdirSync(directory, { recursive: true });
    }
  }

  function shouldLog(level) {
    const configured = LOG_LEVELS[config.logLevel] || LOG_LEVELS.info;
    const current = LOG_LEVELS[level] || LOG_LEVELS.info;
    return current >= configured;
  }

  function writeFileLog(line) {
    if (!config.logToFile) return;
    try {
      fs.appendFileSync(config.logFilePath, line + "\n", "utf8");
    } catch (error) {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "error",
          event: "file_log_write_failed",
          message: error.message
        })
      );
    }
  }

  function log(level, event, metadata = {}) {
    if (!shouldLog(level)) return;

    const entry = sanitizeForLogs({
      timestamp: new Date().toISOString(),
      level,
      event,
      ...metadata
    });
    const line = JSON.stringify(entry);
    console.log(line);
    writeFileLog(line);
  }

  return {
    nextRequestId,
    ensureLogDirectory,
    log
  };
}

module.exports = {
  createLogger
};
