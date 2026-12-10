#!/usr/bin/env node
/**
 * Development server: builds the site, serves website/dist, and rebuilds
 * with live reload whenever content/ or website/ changes.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { build, BuildError } from "../src/build.js";
import { CONTENT_DIR, WEBSITE_DIR, DIST_DIR } from "../src/paths.js";

const PORT = Number(process.env.PORT ?? 4000);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
};

const RELOAD_SCRIPT = `new EventSource("/__dev/events").addEventListener("reload", () => location.reload());`;
const clients = new Set();
let lastError = null;

async function rebuild() {
  try {
    await build({ dev: true });
    lastError = null;
  } catch (err) {
    lastError = err instanceof BuildError ? err.message : err.stack;
    console.error(lastError);
  }
  for (const res of clients) res.write("event: reload\ndata: now\n\n");
}

function serveFile(res, file) {
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === "/__dev/reload.js") {
    res.writeHead(200, { "Content-Type": TYPES[".js"] });
    return res.end(RELOAD_SCRIPT);
  }
  if (url.pathname === "/__dev/events") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    res.write(": connected\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  if (lastError) {
    res.writeHead(500, { "Content-Type": TYPES[".html"] });
    return res.end(
      `<!doctype html><meta charset="utf-8"><title>Build error</title><pre style="white-space:pre-wrap;padding:2rem;font:14px/1.5 ui-monospace,monospace;color:#b00020">${lastError.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</pre><script>${RELOAD_SCRIPT}</script>`
    );
  }

  let file = path.join(DIST_DIR, decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST_DIR)) {
    res.writeHead(403);
    return res.end();
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (fs.existsSync(file)) return serveFile(res, file);
  if (!url.pathname.endsWith("/") && fs.existsSync(path.join(file, "index.html"))) {
    res.writeHead(301, { Location: `${url.pathname}/` });
    return res.end();
  }
  res.writeHead(404, { "Content-Type": TYPES[".html"] });
  const notFound = path.join(DIST_DIR, "404.html");
  return fs.existsSync(notFound) ? fs.createReadStream(notFound).pipe(res) : res.end("Not found");
});

let timer = null;
function scheduleRebuild(changed) {
  if (changed && changed.includes(`${path.sep}dist${path.sep}`)) return;
  clearTimeout(timer);
  timer = setTimeout(rebuild, 120);
}

await rebuild();
for (const dir of [CONTENT_DIR, WEBSITE_DIR]) {
  fs.watch(dir, { recursive: true }, (_event, filename) => {
    const full = filename ? path.join(dir, filename) : "";
    if (full.startsWith(DIST_DIR)) return;
    scheduleRebuild(full);
  });
}
server.listen(PORT, () => console.log(`\n  Dev server running at http://localhost:${PORT}/\n`));
