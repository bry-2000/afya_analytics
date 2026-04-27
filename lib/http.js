function sendJson(res, statusCode, payload) {
  const data = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(data);
}

function sendHtml(res, statusCode, html) {
  res.writeHead(statusCode, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

async function readJsonBody(req, log) {
  const raw = await collectBody(req);
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch (error) {
    if (log) {
      log("warn", "request_json_parse_failed", {
        method: req.method,
        url: req.url,
        message: error.message
      });
    }
    throw new Error("Invalid JSON body");
  }
}

module.exports = {
  sendJson,
  sendHtml,
  readJsonBody
};
