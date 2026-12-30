#!/usr/bin/env node
/**
 * explainer-video · core/render/server.mjs
 * Zero-dependency static HTTP server for deterministic headless rendering & local live preview.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../..");

export function isDirectCliRun(importMetaUrl) {
  const selfAbs = path.resolve(fileURLToPath(importMetaUrl));
  const candidates = [process.argv[1], process.env.pm_exec_path].filter(Boolean);
  for (const cand of candidates) {
    const argAbs = path.resolve(cand);
    try {
      if (fs.realpathSync(selfAbs) === fs.realpathSync(argAbs)) return true;
    } catch {
      if (
        process.platform === "win32"
          ? selfAbs.toLowerCase() === argAbs.toLowerCase()
          : selfAbs === argAbs
      ) {
        return true;
      }
    }
  }
  return false;
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".md": "text/markdown; charset=utf-8",
};

export function startStaticServer({
  rootDir = REPO_ROOT,
  extraMount = null,
  memoryRoutes = null,
  port = 0,
  host = "127.0.0.1",
} = {}) {
  const server = http.createServer((req, res) => {
    try {
      const parsed = new URL(req.url || "/", `http://${host}`);
      let pathname = decodeURIComponent(parsed.pathname);

      // Serve in-memory ephemeral routes (e.g. Studio / MCP generated scene HTML with zero disk writes)
      if (memoryRoutes) {
        const entry = memoryRoutes instanceof Map ? memoryRoutes.get(pathname) : memoryRoutes[pathname];
        if (entry !== undefined) {
          const bodyBuf = Buffer.isBuffer(entry.body) ? entry.body : Buffer.from(String(entry.body ?? ""), "utf-8");
          res.writeHead(200, {
            "Content-Type": entry.contentType || "text/html; charset=utf-8",
            "Content-Length": String(bodyBuf.length),
            "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": "*",
          });
          res.end(bodyBuf);
          return;
        }
      }

      let targetPath = null;
      if (extraMount && pathname.startsWith("/external/")) {
        const rel = pathname.slice("/external/".length);
        targetPath = path.resolve(extraMount, rel);
        if (!targetPath.startsWith(path.resolve(extraMount))) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
      } else {
        const rel = pathname.replace(/^\/+/, "");
        targetPath = path.resolve(rootDir, rel);
        if (!targetPath.startsWith(path.resolve(rootDir))) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
      }

      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
        if (!pathname.endsWith("/")) {
          const qs = parsed.search || "";
          res.writeHead(302, { Location: `${pathname}/${qs}` });
          res.end();
          return;
        }
        targetPath = path.join(targetPath, "index.html");
      }

      if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
        // Fallback: serve vendored Three.js from docs/vendor when node_modules/three is omitted
        if (pathname === "/node_modules/three/build/three.module.js") {
          const vendoredThree = path.join(REPO_ROOT, "docs/vendor/three.module.js");
          if (fs.existsSync(vendoredThree)) {
            res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
            fs.createReadStream(vendoredThree).pipe(res);
            return;
          }
        }
        if (pathname.startsWith("/node_modules/three/examples/jsm/")) {
          const relJsm = pathname.slice("/node_modules/three/examples/jsm/".length);
          const vendoredJsm = path.resolve(REPO_ROOT, "docs/vendor/jsm", relJsm);
          if (vendoredJsm.startsWith(path.resolve(REPO_ROOT, "docs/vendor/jsm")) && fs.existsSync(vendoredJsm)) {
            res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
            fs.createReadStream(vendoredJsm).pipe(res);
            return;
          }
        }
        if (pathname === "/favicon.ico") {
          const fallbackIcon = path.join(REPO_ROOT, "docs/logo.svg");
          if (fs.existsSync(fallbackIcon)) {
            res.writeHead(200, { "Content-Type": "image/svg+xml" });
            fs.createReadStream(fallbackIcon).pipe(res);
            return;
          }
        }
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(`Not found: ${pathname}`);
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const mime = MIME_TYPES[ext] || "application/octet-stream";
      const stat = fs.statSync(targetPath);
      const totalSize = stat.size;
      const rangeHeader = req.headers.range;

      if (rangeHeader && totalSize > 0) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
        if (match) {
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
          if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < totalSize) {
            res.writeHead(206, {
              "Content-Type": mime,
              "Content-Range": `bytes ${start}-${end}/${totalSize}`,
              "Accept-Ranges": "bytes",
              "Content-Length": String(end - start + 1),
              "Cache-Control": "no-store",
              "Access-Control-Allow-Origin": "*",
            });
            fs.createReadStream(targetPath, { start, end }).pipe(res);
            return;
          }
        }
      }

      res.writeHead(200, {
        "Content-Type": mime,
        "Content-Length": String(totalSize),
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      });
      fs.createReadStream(targetPath).pipe(res);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(String(err));
    }
  });

  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        server,
        port: actualPort,
        baseUrl: `http://${host}:${actualPort}`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  const portIdx = args.indexOf("--port");
  const port = portIdx >= 0 ? Number(args[portIdx + 1]) : 4173;
  startStaticServer({ port }).then(({ baseUrl }) => {
    console.log(`Explainer Video dev server running at ${baseUrl}`);
    console.log(`Live Gallery: ${baseUrl}/docs/index.html`);
  });
}
