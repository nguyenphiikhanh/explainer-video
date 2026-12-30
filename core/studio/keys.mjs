#!/usr/bin/env node
/**
 * explainer-video · core/studio/keys.mjs
 * Single-use (1-login / 1-device) Access Key Manager & CLI for Explainer Mini Studio.
 *
 * Security model:
 * - Keys are stored hashed (SHA-256) inside `.studio/keys.json` (mode 0600, gitignored).
 * - Each key can call `claimKeyOnce()` AT MOST ONCE. On first login, a random HttpOnly session
 *   token is bound to that browser (`sessionHash`), and `claimedAt` is permanently stamped so no
 *   other machine or browser can ever sign in with the same key.
 * - Deleting a key immediately invalidates its active session on the next request (no restart).
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { REPO_ROOT, isDirectCliRun } from "../render/server.mjs";

export function resolveKeysFilePath(customPath = null) {
  return path.resolve(customPath || process.env.STUDIO_KEYS_FILE || path.join(REPO_ROOT, ".studio", "keys.json"));
}

function hashSecret(value) {
  return crypto.createHash("sha256").update(String(value || ""), "utf-8").digest("hex");
}

function safeHexEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

function loadStore(keysFile = null) {
  const filePath = resolveKeysFilePath(keysFile);
  if (!fs.existsSync(filePath)) {
    return { version: 1, keys: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.keys)) return { version: 1, keys: [] };
    return parsed;
  } catch {
    return { version: 1, keys: [] };
  }
}

function saveStore(store, keysFile = null) {
  const filePath = resolveKeysFilePath(keysFile);
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2) + "\n", { encoding: "utf-8", mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function isExpiredRecord(rec, nowMs = Date.now()) {
  if (!rec || !rec.expiresAt) return false;
  const exp = Date.parse(rec.expiresAt);
  return Number.isFinite(exp) && nowMs > exp;
}

export function getKeyState(rec, nowMs = Date.now()) {
  if (isExpiredRecord(rec, nowMs)) return "expired";
  if (rec.claimedAt && rec.sessionHash) return "signed_in";
  if (rec.claimedAt && !rec.sessionHash) return "logged_out";
  return "unused";
}

function sanitizeRecord(rec) {
  const state = getKeyState(rec);
  const role = rec.role === "admin" ? "admin" : "user";
  return {
    id: rec.id,
    prefix: rec.prefix,
    label: rec.label || "",
    note: rec.note || "",
    role,
    isAdmin: role === "admin",
    state,
    createdAt: rec.createdAt,
    expiresAt: rec.expiresAt || null,
    claimedAt: rec.claimedAt || null,
    lastSeenAt: rec.lastSeenAt || null,
    loggedOutAt: rec.loggedOutAt || null,
    claimedIp: rec.claimedIp || null,
    claimedUa: rec.claimedUa || null,
  };
}

export function createAccessKey({ label = "", note = "", role = "user", expiresDays = null, keysFile = null } = {}) {
  const store = loadStore(keysFile);
  const id = `k_${crypto.randomBytes(4).toString("hex")}`;
  const rawKey = `evs_${crypto.randomBytes(18).toString("hex")}`;
  const normRole = String(role || "user").toLowerCase() === "admin" ? "admin" : "user";
  const now = new Date();
  const expiresAt =
    expiresDays !== null && Number.isFinite(Number(expiresDays)) && Number(expiresDays) > 0
      ? new Date(now.getTime() + Number(expiresDays) * 86400 * 1000).toISOString()
      : null;

  const record = {
    id,
    prefix: `${rawKey.slice(0, 12)}...`,
    label: String(label || "").trim(),
    note: String(note || "").trim(),
    role: normRole,
    keyHash: hashSecret(rawKey),
    sessionHash: null,
    createdAt: now.toISOString(),
    expiresAt,
    claimedAt: null,
    lastSeenAt: null,
    loggedOutAt: null,
    claimedIp: null,
    claimedUa: null,
  };

  store.keys.push(record);
  saveStore(store, keysFile);

  return {
    ok: true,
    id,
    key: rawKey,
    prefix: record.prefix,
    label: record.label,
    note: record.note,
    role: record.role,
    isAdmin: record.role === "admin",
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    keysFile: resolveKeysFilePath(keysFile),
  };
}

export function listAccessKeys({ signedInOnly = false, includeInactive = false, keysFile = null } = {}) {
  const store = loadStore(keysFile);
  let records = store.keys.map(sanitizeRecord);
  if (signedInOnly) {
    records = records.filter((r) => r.state === "signed_in");
  } else if (!includeInactive) {
    records = records.filter((r) => r.state === "unused" || r.state === "signed_in");
  }
  return {
    keysFile: resolveKeysFilePath(keysFile),
    totalStored: store.keys.length,
    count: records.length,
    signedInCount: store.keys.filter((r) => getKeyState(r) === "signed_in").length,
    unusedCount: store.keys.filter((r) => getKeyState(r) === "unused").length,
    keys: records,
  };
}

export function deleteAccessKey(identifier, { keysFile = null } = {}) {
  const q = String(identifier || "").trim();
  if (!q) {
    return { ok: false, error: "Cần truyền ID key (vd: k_a1b2c3d4) hoặc chuỗi key đầy đủ cần xoá." };
  }
  const store = loadStore(keysFile);
  const qHash = hashSecret(q);

  let idx = store.keys.findIndex((k) => k.id === q || safeHexEqual(k.keyHash, qHash));
  if (idx < 0) {
    const cleanPrefix = q.replace(/\.\.\.$/, "");
    const prefixMatches = store.keys
      .map((k, i) => ({ k, i }))
      .filter(({ k }) => k.prefix.startsWith(cleanPrefix) && cleanPrefix.length >= 8);
    if (prefixMatches.length === 1) {
      idx = prefixMatches[0].i;
    } else if (prefixMatches.length > 1) {
      return { ok: false, error: `Có ${prefixMatches.length} key khớp tiền tố '${q}', hãy truyền chính xác ID key.` };
    }
  }

  if (idx < 0) {
    return { ok: false, error: `Không tìm thấy key '${q}'.` };
  }

  const [removed] = store.keys.splice(idx, 1);
  saveStore(store, keysFile);
  return { ok: true, deleted: sanitizeRecord(removed) };
}

export function claimKeyOnce(rawKey, { ip = "", userAgent = "", keysFile = null } = {}) {
  const trimmed = String(rawKey || "").trim();
  if (!trimmed) {
    return { ok: false, status: 400, code: "EMPTY_KEY", error: "Vui lòng nhập Access Key để đăng nhập." };
  }

  const store = loadStore(keysFile);
  const hashed = hashSecret(trimmed);
  const rec = store.keys.find((k) => safeHexEqual(k.keyHash, hashed));

  if (!rec) {
    return { ok: false, status: 401, code: "INVALID_KEY", error: "Access Key không hợp lệ hoặc đã bị xoá." };
  }

  if (isExpiredRecord(rec)) {
    return { ok: false, status: 403, code: "EXPIRED_KEY", error: "Access Key này đã hết hạn sử dụng." };
  }

  if (rec.claimedAt) {
    return {
      ok: false,
      status: 403,
      code: "KEY_ALREADY_USED",
      error:
        "Key này đã được sử dụng để đăng nhập trước đó. Mỗi key chỉ cho phép đăng nhập 1 lần duy nhất.",
    };
  }

  const sessionToken = crypto.randomBytes(32).toString("hex");
  const nowIso = new Date().toISOString();
  rec.claimedAt = nowIso;
  rec.lastSeenAt = nowIso;
  rec.claimedIp = String(ip || "").slice(0, 64) || null;
  rec.claimedUa = String(userAgent || "").slice(0, 180) || null;
  rec.sessionHash = hashSecret(sessionToken);

  saveStore(store, keysFile);

  return {
    ok: true,
    sessionToken,
    keyInfo: sanitizeRecord(rec),
  };
}

export function verifySessionToken(sessionToken, { touch = true, keysFile = null } = {}) {
  const raw = String(sessionToken || "").trim();
  if (!raw) return null;

  const store = loadStore(keysFile);
  const sHash = hashSecret(raw);
  const rec = store.keys.find((k) => k.sessionHash && safeHexEqual(k.sessionHash, sHash));
  if (!rec || isExpiredRecord(rec)) return null;

  if (touch) {
    const now = Date.now();
    const last = rec.lastSeenAt ? Date.parse(rec.lastSeenAt) : 0;
    if (!Number.isFinite(last) || now - last > 60_000) {
      rec.lastSeenAt = new Date(now).toISOString();
      try {
        saveStore(store, keysFile);
      } catch {
        // ignore transient write error on lastSeenAt touch
      }
    }
  }

  return sanitizeRecord(rec);
}

export function logoutSessionToken(sessionToken, { keysFile = null } = {}) {
  const raw = String(sessionToken || "").trim();
  if (!raw) return { ok: false };
  const store = loadStore(keysFile);
  const sHash = hashSecret(raw);
  const rec = store.keys.find((k) => k.sessionHash && safeHexEqual(k.sessionHash, sHash));
  if (!rec) return { ok: false };

  // Clear sessionHash so this browser is signed out, while keeping claimedAt stamped so the key cannot be reused
  rec.sessionHash = null;
  rec.loggedOutAt = new Date().toISOString();
  saveStore(store, keysFile);
  return { ok: true, id: rec.id };
}

// ==================== CLI ====================

function fmtDate(iso) {
  if (!iso) return "-";
  return iso.replace("T", " ").slice(0, 16) + "Z";
}

function stateLabel(st) {
  if (st === "signed_in") return "Đang đăng nhập (khoá 1 máy)";
  if (st === "unused") return "Chưa dùng (sẵn sàng)";
  if (st === "logged_out") return "Đã đăng xuất (hết lượt)";
  if (st === "expired") return "Hết hạn";
  return st;
}

function printCliHelp() {
  console.log(`Quản lý Access Key đăng nhập 1 lần cho Explainer Mini Studio

Cách dùng:
  npm run studio:key:create [-- --label "Tên người dùng" --admin --days 30 --note "Ghi chú"]
  npm run studio:key:list [-- --all | --signed-in | --json]
  npm run studio:key:delete -- <KEY_ID hoặc chuỗi key>

Phân quyền:
  --admin / --role admin    Tạo key Admin (mở khoá thêm 60 FPS & 4 luồng render)
  (mặc định: user)          Key thường (giới hạn tối đa 30 FPS & 2 luồng render)

Hoặc gọi trực tiếp:
  node core/studio/keys.mjs create --label "Admin" --admin
  node core/studio/keys.mjs create --label "Khách A"
  node core/studio/keys.mjs list
  node core/studio/keys.mjs delete k_a1b2c3d4`);
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length && !args[i + 1].startsWith("--") ? args[i + 1] : d;
  };
  const asJson = args.includes("--json");

  if (!cmd || cmd === "--help" || cmd === "-h") {
    printCliHelp();
    process.exit(0);
  }

  if (cmd === "create") {
    const role = args.includes("--admin") ? "admin" : getOpt("--role", "user");
    const res = createAccessKey({
      label: getOpt("--label", ""),
      note: getOpt("--note", ""),
      role,
      expiresDays: getOpt("--days") !== null ? Number(getOpt("--days")) : null,
      keysFile: getOpt("--file"),
    });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log("\n  ✓ Đã tạo Access Key mới (chỉ hiển thị 1 lần duy nhất!)\n");
      console.log(`  ID         : ${res.id}`);
      console.log(`  Access Key : ${res.key}`);
      console.log(`  Quyền      : ${res.isAdmin ? "ADMIN (mở khoá 60 FPS & 4 luồng)" : "USER (tối đa 30 FPS & 2 luồng)"}`);
      if (res.label) console.log(`  Nhãn       : ${res.label}`);
      if (res.expiresAt) console.log(`  Hết hạn    : ${fmtDate(res.expiresAt)}`);
      console.log(`  Lưu tại    : ${res.keysFile}`);
      console.log("\n  Lưu ý: Mỗi key chỉ được phép đăng nhập 1 lần duy nhất trên 1 thiết bị.\n");
    }
    process.exit(0);
  }

  if (cmd === "list") {
    const info = listAccessKeys({
      signedInOnly: args.includes("--signed-in"),
      includeInactive: args.includes("--all"),
      keysFile: getOpt("--file"),
    });
    if (asJson) {
      console.log(JSON.stringify(info, null, 2));
    } else {
      console.log(
        `\n  🔑 Danh sách Key hoạt động (${info.count} hiển thị · ${info.signedInCount} đang đăng nhập · ${info.unusedCount} chưa dùng / tổng ${info.totalStored})\n`
      );
      if (info.keys.length === 0) {
        console.log("  (Chưa có key hoạt động nào. Tạo key mới bằng: npm run studio:key:create)\n");
      } else {
        for (const k of info.keys) {
          const roleTag = k.isAdmin ? "[ADMIN]" : "[user] ";
          const labelPart = k.label ? ` · ${k.label}` : "";
          const ipPart = k.claimedIp ? ` · IP=${k.claimedIp}` : "";
          const seenPart = k.lastSeenAt ? ` · hoạt động=${fmtDate(k.lastSeenAt)}` : "";
          console.log(
            `  ${k.id.padEnd(11)} ${roleTag} ${k.prefix.padEnd(16)} [${stateLabel(k.state)}]${labelPart}${ipPart}${seenPart}`
          );
        }
        console.log("\n  Mẹo: thêm `--all` để xem cả key đã đăng xuất/hết hạn, hoặc xoá bằng `npm run studio:key:delete -- <ID>`.\n");
      }
    }
    process.exit(0);
  }

  if (cmd === "delete" || cmd === "rm" || cmd === "revoke") {
    const target = args.slice(1).find((a) => !a.startsWith("--"));
    const res = deleteAccessKey(target, { keysFile: getOpt("--file") });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else if (!res.ok) {
      console.error(`\n  ✕ ${res.error}\n`);
      process.exit(1);
    } else {
      console.log(
        `\n  ✓ Đã xoá key ${res.deleted.id} (${res.deleted.prefix}${res.deleted.label ? ` · ${res.deleted.label}` : ""}) — mọi phiên đăng nhập của key này đã bị thu hồi ngay lập tức.\n`
      );
    }
    process.exit(0);
  }

  console.error(`Lệnh không hỗ trợ: ${cmd}`);
  printCliHelp();
  process.exit(1);
}
