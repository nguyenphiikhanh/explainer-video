/**
 * PM2 Ecosystem config for Explainer Mini Studio (Codex + MCP · Zero-Disk MP4 Stream)
 *
 * NOTE: Named `.cjs` because `package.json` uses `"type": "module"`.
 * MUST run with `instances: 1` in `fork` mode (job queue, SSE & RAM MP4 buffers are in-memory).
 *
 * Usage:
 *   pm2 start ecosystem.config.cjs --env production
 *   pm2 logs explainer-studio
 *   pm2 restart explainer-studio
 *   pm2 save && pm2 startup
 */

const os = require("node:os");
const path = require("node:path");

const HOME = os.homedir();
const DEFAULT_PATH = [
  path.join(HOME, ".local", "bin"),
  "/usr/local/bin",
  "/usr/bin",
  "/bin",
  process.env.PATH || "",
]
  .filter(Boolean)
  .join(":");

module.exports = {
  apps: [
    {
      name: "explainer-studio",
      script: "core/studio/server.mjs",
      cwd: __dirname,
      interpreter: "node",
      exec_mode: "fork",
      instances: 1,
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      kill_timeout: 10000,
      max_memory_restart: "4G",
      merge_logs: true,
      time: true,
      out_file: path.join(__dirname, "logs", "studio-out.log"),
      error_file: path.join(__dirname, "logs", "studio-error.log"),
      env: {
        NODE_ENV: "development",
        STUDIO_AUTOSTART: "1",
        STUDIO_HOST: "127.0.0.1",
        STUDIO_PORT: 4177,
        STUDIO_MAX_CONCURRENT: 1,
        STUDIO_MAX_QUEUE: 10,
        FFMPEG_PRESET: "fast",
        VIENEU_MODEL: "q8",
        PATH: DEFAULT_PATH,
      },
      env_production: {
        NODE_ENV: "production",
        STUDIO_AUTOSTART: "1",
        STUDIO_HOST: "127.0.0.1",
        STUDIO_PORT: 4177,
        STUDIO_MAX_CONCURRENT: 1,
        STUDIO_MAX_QUEUE: 10,
        FFMPEG_PRESET: "veryfast",
        VIENEU_MODEL: "q8",
        PATH: DEFAULT_PATH,
      },
    },
  ],
};
