import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = path.resolve(__dirname, "../docs");

const MIME = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function serveDocsAssetsInDev() {
  const staticPrefixes = ["/audio/", "/cards/", "/demos/", "/runtime/", "/vendor/", "/logo.svg"];
  return {
    name: "serve-docs-assets-in-dev",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || "/").split("?")[0];
        if (!staticPrefixes.some((p) => rawUrl === p || rawUrl.startsWith(p))) {
          return next();
        }
        const abs = path.resolve(DOCS_DIR, rawUrl.replace(/^\/+/, ""));
        if (!abs.startsWith(DOCS_DIR) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
          return next();
        }
        const stat = fs.statSync(abs);
        const mime = MIME[path.extname(abs).toLowerCase()] || "application/octet-stream";
        const range = req.headers.range;
        if (range && stat.size > 0) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
          if (m) {
            const start = m[1] ? Number(m[1]) : 0;
            const end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
            if (start <= end && start < stat.size) {
              res.writeHead(206, {
                "Content-Type": mime,
                "Content-Range": `bytes ${start}-${end}/${stat.size}`,
                "Accept-Ranges": "bytes",
                "Content-Length": String(end - start + 1),
              });
              fs.createReadStream(abs, { start, end }).pipe(res);
              return;
            }
          }
        }
        res.writeHead(200, {
          "Content-Type": mime,
          "Content-Length": String(stat.size),
          "Accept-Ranges": "bytes",
        });
        fs.createReadStream(abs).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), serveDocsAssetsInDev()],
  base: "./",
  build: {
    outDir: "../docs",
    emptyOutDir: false,
    assetsDir: "assets",
    sourcemap: false,
  },
});
