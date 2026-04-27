const fs = require("fs");
const path = require("path");

function resolveStaticPath(pathname, rootDir) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const normalizedPath = path.normalize(requestedPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const absolutePath = path.join(rootDir, normalizedPath);

  if (!absolutePath.startsWith(rootDir)) return null;
  return absolutePath;
}

function serveStaticFile(pathname, res, rootDir, mimeTypes, sendJson) {
  const filePath = resolveStaticPath(pathname, rootDir);
  if (!filePath) {
    sendJson(res, 403, { success: false, message: "Forbidden path" });
    return;
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    sendJson(res, 404, { success: false, message: "Not found" });
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[extension] || "application/octet-stream";
  const content = fs.readFileSync(filePath);
  res.writeHead(200, { "Content-Type": contentType });
  res.end(content);
}

function callbackPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Callback Received</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 2rem; color: #1f2937; }
    .card { max-width: 680px; margin: 0 auto; border: 1px solid #d1d5db; border-radius: 8px; padding: 1rem 1.25rem; }
    code { background: #f3f4f6; padding: 0.1rem 0.35rem; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Callback Endpoint Is Reachable</h1>
    <p>This endpoint is available at <code>/callback</code> for handshake configuration and verification.</p>
    <p>You can now return to the main app and continue the flow.</p>
  </div>
</body>
</html>`;
}

module.exports = {
  serveStaticFile,
  callbackPage
};
