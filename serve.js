/*
 * Tiny static file server for local use.
 * Run it with: node serve.js
 * Then open http://localhost:8000
 *
 * Why this exists: some browsers do not keep localStorage when a page is
 * opened directly from disk (file://). Serving over http://localhost makes
 * your token and watchlist survive reloads.
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.argv[2] || 8000);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url, "http://localhost").pathname
  );
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.join(root, relative);

  // Never serve anything outside this folder.
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    response.writeHead(403, { "content-type": "text/plain" });
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "content-type":
        contentTypes[path.extname(filePath).toLowerCase()] ||
        "application/octet-stream",
      "cache-control": "no-store",
    });
    response.end(data);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Movie is running at http://localhost:${port}`);
  console.log("Press Ctrl+C to stop.");
});
