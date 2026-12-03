const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const next = require("next");
const { Server } = require("socket.io");

const store = require("./lib/store");
const { ensureHttpsCertificates } = require("./lib/certs");
const { getNetworkInfoWithQR, getLanInterfaces, renderTerminalQR } = require("./lib/network");

const dev = process.env.NODE_ENV !== "production";
const HOSTNAME = "0.0.0.0";
const HTTPS_PORT = parseInt(process.env.HTTPS_PORT || process.env.PORT || "3443", 10);
const HTTP_PORT = parseInt(process.env.HTTP_PORT || "3000", 10);
const COOKIE_NAME = "hr_comlab_sid";

// Unlimited size for local chat files ("file" / "image"); sensible caps for avatars & emojis
const SMALL_UPLOAD_LIMITS = {
  avatar: 10 * 1024 * 1024, // 10 MB
  emoji: 5 * 1024 * 1024,   // 5 MB
};

const IMAGE_MIMES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
  "image/avif": "avif",
};

const MIME_TO_EXT = {
  ...IMAGE_MIMES,
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/x-matroska": "mkv",
  "video/ogg": "ogv",
  "video/x-msvideo": "avi",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
  "audio/webm": "weba",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/x-7z-compressed": "7z",
  "application/x-rar-compressed": "rar",
  "application/gzip": "gz",
  "application/json": "json",
  "text/plain": "txt",
  "text/markdown": "md",
  "text/csv": "csv",
  "text/html": "html",
  "text/css": "css",
  "text/javascript": "js",
  "application/javascript": "js",
};

const EXT_TO_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
  ".ogv": "video/ogg",
  ".avi": "video/x-msvideo",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".7z": "application/x-7z-compressed",
  ".rar": "application/x-rar-compressed",
  ".tar": "application/x-tar",
  ".gz": "application/gzip",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
  ".sh": "text/plain; charset=utf-8",
  ".bat": "text/plain; charset=utf-8",
  ".ps1": "text/plain; charset=utf-8",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const VIDEO_EXTS = new Set(["mp4", "m4v", "webm", "mov", "ogv", "mkv"]);
const AUDIO_EXTS = new Set(["mp3", "wav", "ogg", "m4a", "flac", "aac", "weba"]);
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif"]);
const ARCHIVE_EXTS = new Set(["zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz", "iso"]);
const CODE_EXTS = new Set([
  "js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "h", "hpp", "cs", "go", "rs",
  "php", "rb", "sh", "bash", "bat", "ps1", "sql", "json", "yaml", "yml", "xml",
  "html", "css", "scss", "md", "ini", "conf", "env", "toml",
]);

function classifyFileCategory(ext, mimeType) {
  const e = String(ext || "").toLowerCase();
  const m = String(mimeType || "").toLowerCase();
  if (IMAGE_EXTS.has(e) || m.startsWith("image/")) return "image";
  if (VIDEO_EXTS.has(e) || m.startsWith("video/")) return "video";
  if (AUDIO_EXTS.has(e) || m.startsWith("audio/")) return "audio";
  if (e === "pdf" || m === "application/pdf") return "pdf";
  if (ARCHIVE_EXTS.has(e)) return "archive";
  if (CODE_EXTS.has(e)) return "code";
  return "file";
}

store.loadStore();
const tlsOptions = ensureHttpsCertificates();

const app = next({ dev, hostname: HOSTNAME, port: HTTPS_PORT });
const handle = app.getRequestHandler();

function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  for (const part of String(cookieHeader).split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      list[k] = decodeURIComponent(v);
    } catch (_) {
      list[k] = v;
    }
  }
  return list;
}

function getSessionTokenFromReq(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[COOKIE_NAME]) return cookies[COOKIE_NAME];
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) return authHeader.slice(7).trim();
  return null;
}

function setSessionCookie(res, token) {
  const maxAge = 30 * 24 * 60 * 60;
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${maxAge}`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`
  );
}

function sendJson(res, statusCode, payload) {
  if (res.headersSent) return;
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Anfrage zu groß."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_) {
        reject(new Error("Ungültiges JSON."));
      }
    });
    req.on("error", () => reject(new Error("Fehler beim Lesen der Anfrage.")));
  });
}

function serveCaCert(res) {
  res.writeHead(200, {
    "Content-Type": "application/x-x509-ca-cert",
    "Content-Disposition": 'attachment; filename="HR-inter-ComLab-CA.crt"',
    "Cache-Control": "no-store",
  });
  res.end(tlsOptions.caCertPem);
}

// --- Streaming File Upload (No size limit for LAN chat files, zero RAM buffering!) ---
function handleUpload(req, res) {
  const token = getSessionTokenFromReq(req);
  const user = store.getUserBySessionToken(token);
  if (!user) {
    return sendJson(res, 401, { error: "Nicht angemeldet." });
  }

  // Disable timeouts so multi-GB LAN transfers never abort mid-stream
  if (typeof req.setTimeout === "function") req.setTimeout(0);
  if (typeof res.setTimeout === "function") res.setTimeout(0);

  const rawKind = String(req.headers["x-upload-kind"] || "file").toLowerCase();
  const isAvatarOrEmoji = rawKind === "avatar" || rawKind === "emoji";
  const maxBytes = isAvatarOrEmoji ? SMALL_UPLOAD_LIMITS[rawKind] : Infinity;

  if (!isAvatarOrEmoji) {
    const channelId = String(req.headers["x-channel-id"] || "");
    if (channelId) {
      const ch = store.getChannelById(channelId);
      if (!ch || !store.canAccessChannel(user, ch)) {
        return sendJson(res, 403, { error: "Keine Berechtigung für diesen Channel." });
      }
    }
  }

  const contentType = String(req.headers["content-type"] || "application/octet-stream")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (isAvatarOrEmoji && !IMAGE_MIMES[contentType]) {
    return sendJson(res, 400, {
      error: "Für Profilbilder & Emojis werden nur Bilder (PNG, JPG, GIF, WEBP) unterstützt.",
    });
  }

  let rawOrigName = "datei";
  if (req.headers["x-file-name"]) {
    try {
      rawOrigName = decodeURIComponent(String(req.headers["x-file-name"]));
    } catch (_) {}
  }
  rawOrigName = path.basename(rawOrigName).slice(0, 180) || "datei";

  // Extract clean extension from original filename or MIME type
  const origExtRaw = path.extname(rawOrigName).replace(/^\./, "").toLowerCase();
  const safeOrigExt = /^[a-z0-9]{1,12}$/.test(origExtRaw) ? origExtRaw : "";
  const ext = isAvatarOrEmoji
    ? IMAGE_MIMES[contentType]
    : safeOrigExt || MIME_TO_EXT[contentType] || "bin";

  const prefix = rawKind === "avatar" ? "avatar-" : rawKind === "emoji" ? "emoji-" : "file-";
  const filename = `${prefix}${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const targetPath = path.join(store.UPLOADS_DIR, filename);

  const writeStream = fs.createWriteStream(targetPath);
  let totalBytes = 0;
  let aborted = false;
  let completed = false;

  function cleanupPartial() {
    try {
      writeStream.destroy();
    } catch (_) {}
    if (fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch (_) {}
    }
  }

  req.on("data", (chunk) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      aborted = true;
      cleanupPartial();
      const mb = Math.round(maxBytes / (1024 * 1024));
      sendJson(res, 413, { error: `Datei ist zu groß (maximal ${mb} MB erlaubt).` });
      req.destroy();
    }
  });

  req.on("aborted", () => {
    if (!completed) {
      aborted = true;
      cleanupPartial();
    }
  });

  req.on("error", () => {
    if (!completed && !aborted) {
      aborted = true;
      cleanupPartial();
      sendJson(res, 500, { error: "Fehler beim Empfangen der Datei." });
    }
  });

  writeStream.on("error", (err) => {
    if (!aborted) {
      aborted = true;
      console.error("[Upload] Schreibfehler:", err);
      cleanupPartial();
      sendJson(res, 500, { error: "Datei konnte lokal nicht gespeichert werden." });
    }
  });

  writeStream.on("finish", () => {
    if (aborted) return;
    completed = true;
    if (totalBytes === 0) {
      cleanupPartial();
      return sendJson(res, 400, { error: "Leere Datei erhalten." });
    }
    const resolvedMime =
      contentType && contentType !== "application/octet-stream"
        ? contentType
        : EXT_TO_MIME[`.${ext}`] || "application/octet-stream";
    const category = classifyFileCategory(ext, resolvedMime);

    return sendJson(res, 200, {
      url: `/api/uploads/${filename}`,
      filename,
      originalName: rawOrigName,
      size: totalBytes,
      mimeType: resolvedMime,
      category,
      kind: rawKind,
    });
  });

  req.pipe(writeStream);
}

// --- Serve Uploaded Files with HTTP Range Streaming (206) for Video/Audio & Download Support ---
function handleServeUpload(req, res, pathname, searchParams) {
  const token = getSessionTokenFromReq(req);
  const user = store.getUserBySessionToken(token);
  if (!user) {
    res.writeHead(401);
    res.end("Anmeldung erforderlich");
    return;
  }

  let rawName = "";
  try {
    rawName = decodeURIComponent(pathname.replace("/api/uploads/", ""));
  } catch (_) {
    res.writeHead(400);
    res.end("Ungültiger Dateiname");
    return;
  }

  const safeName = path.basename(rawName);
  if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    res.writeHead(400);
    res.end("Ungültiger Dateiname");
    return;
  }

  const fullPath = path.join(store.UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    res.writeHead(404);
    res.end("Datei nicht gefunden");
    return;
  }

  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const ext = path.extname(safeName).toLowerCase();
  const mime = EXT_TO_MIME[ext] || "application/octet-stream";

  const forceDownload = searchParams.get("download") === "1";
  const downloadNameRaw = searchParams.get("name") || safeName;
  const cleanDownloadName = path.basename(downloadNameRaw).replace(/["\r\n]/g, "_");

  const baseHeaders = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  };

  if (forceDownload) {
    const asciiFallback = cleanDownloadName.replace(/[^\x20-\x7E]/g, "_");
    baseHeaders["Content-Disposition"] = `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(cleanDownloadName)}`;
  }

  const rangeHeader = req.headers.range;
  if (rangeHeader && !forceDownload) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
    if (match) {
      let start = match[1] ? parseInt(match[1], 10) : 0;
      let end = match[2] ? parseInt(match[2], 10) : fileSize - 1;
      if (!match[1] && match[2]) {
        // Suffix range: bytes=-500
        start = Math.max(0, fileSize - parseInt(match[2], 10));
        end = fileSize - 1;
      }
      if (isNaN(start) || isNaN(end) || start > end || start >= fileSize) {
        res.writeHead(416, { "Content-Range": `bytes */${fileSize}` });
        res.end();
        return;
      }
      end = Math.min(end, fileSize - 1);
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Content-Length": chunkSize,
      });
      const stream = fs.createReadStream(fullPath, { start, end });
      stream.on("error", () => res.end());
      stream.pipe(res);
      return;
    }
  }

  res.writeHead(200, {
    ...baseHeaders,
    "Content-Length": fileSize,
  });
  const stream = fs.createReadStream(fullPath);
  stream.on("error", () => res.end());
  stream.pipe(res);
}

// --- Link Preview Metadata Fetcher (OpenGraph / Title / YouTube / Vimeo / Direct Media) ---
const linkPreviewCache = new Map(); // url -> { data, ts }
const LINK_CACHE_TTL_MS = 30 * 60 * 1000;

function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&auml;/g, "ä")
    .replace(/&ouml;/g, "ö")
    .replace(/&uuml;/g, "ü")
    .replace(/&Auml;/g, "Ä")
    .replace(/&Ouml;/g, "Ö")
    .replace(/&Uuml;/g, "Ü")
    .replace(/&szlig;/g, "ß")
    .replace(/&#(\d+);/g, (_, num) => {
      try {
        return String.fromCodePoint(parseInt(num, 10));
      } catch (_) {
        return "";
      }
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch (_) {
        return "";
      }
    })
    .replace(/\s+/g, " ")
    .trim();
}

function extractMetaTag(html, attrName, attrValue) {
  const esc = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]*${attrName}=["']${esc}["'][^>]*content=["']([^"']+)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${esc}["'][^>]*>`, "i"),
  ];
  for (const rx of patterns) {
    const m = html.match(rx);
    if (m && m[1]) return decodeHtmlEntities(m[1]);
  }
  return "";
}

function extractHtmlMetadata(html, baseUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    extractMetaTag(html, "property", "og:title") ||
    extractMetaTag(html, "name", "twitter:title") ||
    (titleMatch ? decodeHtmlEntities(titleMatch[1]) : "");

  const description =
    extractMetaTag(html, "property", "og:description") ||
    extractMetaTag(html, "name", "twitter:description") ||
    extractMetaTag(html, "name", "description") ||
    "";

  const siteName = extractMetaTag(html, "property", "og:site_name") || "";

  let image =
    extractMetaTag(html, "property", "og:image") ||
    extractMetaTag(html, "name", "twitter:image") ||
    "";

  if (image) {
    try {
      image = new URL(image, baseUrl).href;
    } catch (_) {
      image = "";
    }
  }

  return {
    title: title.slice(0, 180),
    description: description.slice(0, 320),
    siteName: siteName.slice(0, 80),
    image,
  };
}

function fetchHtmlSnippet(targetUrl, redirectsLeft = 3) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch (_) {
      return resolve(null);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return resolve(null);
    }

    const client = parsed.protocol === "https:" ? https : http;
    const req = client.request(
      parsed,
      {
        method: "GET",
        timeout: 4500,
        rejectUnauthorized: false, // Allows previewing local LAN HTTPS tools too
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; HR-inter-ComLab/5.1; +LAN-Preview)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "Accept-Language": "de-DE,de;q=0.9,en;q=0.8",
        },
      },
      (resp) => {
        if (
          resp.statusCode >= 300 &&
          resp.statusCode < 400 &&
          resp.headers.location &&
          redirectsLeft > 0
        ) {
          resp.resume();
          try {
            const nextUrl = new URL(resp.headers.location, targetUrl).href;
            return resolve(fetchHtmlSnippet(nextUrl, redirectsLeft - 1));
          } catch (_) {
            return resolve(null);
          }
        }

        if (resp.statusCode < 200 || resp.statusCode >= 300) {
          resp.resume();
          return resolve(null);
        }

        const ctype = String(resp.headers["content-type"] || "").toLowerCase();
        if (!ctype.includes("text/html") && !ctype.includes("application/xhtml")) {
          resp.resume();
          return resolve(null);
        }

        const chunks = [];
        let bytes = 0;
        const MAX_HTML = 350 * 1024;
        resp.on("data", (chunk) => {
          bytes += chunk.length;
          chunks.push(chunk);
          if (bytes >= MAX_HTML) {
            resp.destroy();
          }
        });
        resp.on("end", () => {
          resolve({
            finalUrl: targetUrl,
            html: Buffer.concat(chunks).toString("utf8"),
          });
        });
        resp.on("close", () => {
          resolve({
            finalUrl: targetUrl,
            html: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy();
      resolve(null);
    });
    req.on("error", () => resolve(null));
    req.end();
  });
}

async function handleLinkPreview(req, res, searchParams) {
  const token = getSessionTokenFromReq(req);
  const user = store.getUserBySessionToken(token);
  if (!user) {
    return sendJson(res, 401, { error: "Nicht angemeldet." });
  }

  const rawUrl = String(searchParams.get("url") || "").trim();
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch (_) {
    return sendJson(res, 400, { ok: false, error: "Ungültige URL." });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return sendJson(res, 400, { ok: false, error: "Nur HTTP/HTTPS erlaubt." });
  }

  const cacheKey = parsed.href;
  const cached = linkPreviewCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < LINK_CACHE_TTL_MS) {
    return sendJson(res, 200, cached.data);
  }

  const fetched = await fetchHtmlSnippet(cacheKey);
  let result;
  if (fetched && fetched.html) {
    const meta = extractHtmlMetadata(fetched.html, fetched.finalUrl);
    result = {
      ok: Boolean(meta.title || meta.description || meta.image),
      url: fetched.finalUrl,
      domain: parsed.hostname,
      ...meta,
    };
  } else {
    result = {
      ok: false,
      url: cacheKey,
      domain: parsed.hostname,
    };
  }

  if (linkPreviewCache.size > 250) {
    const oldestKey = linkPreviewCache.keys().next().value;
    if (oldestKey) linkPreviewCache.delete(oldestKey);
  }
  linkPreviewCache.set(cacheKey, { data: result, ts: Date.now() });
  return sendJson(res, 200, result);
}

app.prepare().then(async () => {
  const httpsServer = https.createServer(
    { key: tlsOptions.key, cert: tlsOptions.cert },
    async (req, res) => {
      try {
        const parsedUrl = new URL(req.url || "/", "https://localhost");
        const pathname = parsedUrl.pathname || "/";

        if (req.method === "GET" && pathname === "/api/health") {
          return sendJson(res, 200, {
            ok: true,
            https: true,
            version: "5.1.0",
            uptime: Math.round(process.uptime()),
          });
        }

        if (req.method === "GET" && pathname === "/api/ca-cert") {
          return serveCaCert(res);
        }

        if (req.method === "GET" && pathname === "/api/network-info") {
          const info = await getNetworkInfoWithQR(HTTPS_PORT, HTTP_PORT, "https");
          return sendJson(res, 200, info);
        }

        if (req.method === "GET" && pathname === "/api/link-preview") {
          return await handleLinkPreview(req, res, parsedUrl.searchParams);
        }

        if (req.method === "GET" && pathname === "/api/auth/status") {
          const s = store.getState();
          const token = getSessionTokenFromReq(req);
          const user = store.getUserBySessionToken(token);
          return sendJson(res, 200, {
            needsSetup: store.needsSetup(),
            allowRegistration: Boolean(s.settings.allowRegistration),
            requireApproval: Boolean(s.settings.requireApproval),
            user: user ? store.sanitizeUser(user) : null,
          });
        }

        if (req.method === "POST" && pathname === "/api/auth/setup") {
          const body = await readJsonBody(req);
          const result = store.setupMasterAdmin(body);
          if (result.error) return sendJson(res, 400, { error: result.error });
          setSessionCookie(res, result.token);
          return sendJson(res, 200, { user: result.user });
        }

        if (req.method === "POST" && pathname === "/api/auth/login") {
          const body = await readJsonBody(req);
          const result = store.authenticateUser(body);
          if (result.error) return sendJson(res, 401, { error: result.error });
          setSessionCookie(res, result.token);
          return sendJson(res, 200, { user: result.user });
        }

        if (req.method === "POST" && pathname === "/api/auth/register") {
          const body = await readJsonBody(req);
          const result = store.registerUser(body);
          if (result.error) return sendJson(res, 400, { error: result.error });
          if (result.pending) {
            notifyAdminsStateRefresh();
            return sendJson(res, 200, { pending: true, user: result.user });
          }
          setSessionCookie(res, result.token);
          notifyAdminsStateRefresh();
          return sendJson(res, 200, { user: result.user });
        }

        if (req.method === "POST" && pathname === "/api/auth/logout") {
          const token = getSessionTokenFromReq(req);
          store.deleteSession(token);
          clearSessionCookie(res);
          return sendJson(res, 200, { ok: true });
        }

        if (req.method === "POST" && pathname === "/api/upload") {
          return handleUpload(req, res);
        }

        if (req.method === "GET" && pathname.startsWith("/api/uploads/")) {
          return handleServeUpload(req, res, pathname, parsedUrl.searchParams);
        }

        await handle(req, res);
      } catch (err) {
        console.error("[HTTPS] Fehler:", err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end("Interner Serverfehler");
        }
      }
    }
  );

  const io = new Server(httpsServer, {
    cors: { origin: true, credentials: true },
    maxHttpBufferSize: 1e7,
  });

  const connectedSockets = new Map(); // socket.id -> { socket, userId }
  // channelId -> Map<socketId, { socketId, userId, username, color, avatarUrl, muted, serverMuted, deafened, speaking, listenOnly }>
  const voiceRooms = new Map();
  // Keep server-mute flag per userId across channel switches until unmuted
  const serverMutedUsers = new Set();

  function getSocketUser(socket) {
    if (!socket.data.userId) return null;
    const u = store.getUserById(socket.data.userId);
    if (!u || u.status !== "active") return null;
    return u;
  }

  function findSocketsByUserId(userId) {
    const list = [];
    for (const { socket } of connectedSockets.values()) {
      if (socket.data.userId === userId) list.push(socket);
    }
    return list;
  }

  function syncSocketRooms(socket, user) {
    for (const room of socket.rooms) {
      if (room.startsWith("ch:")) {
        socket.leave(room);
      }
    }
    const accessible = store.getAccessibleChannelsForUser(user);
    for (const ch of accessible) {
      socket.join(`ch:${ch.id}`);
    }
    socket.join(`user:${user.id}`);
  }

  function getVisibleVoiceStateForUser(user) {
    const visible = {};
    const accessibleVoiceIds = new Set(
      store
        .getAccessibleChannelsForUser(user)
        .filter((c) => c.type === "voice")
        .map((c) => c.id)
    );
    for (const [channelId, peersMap] of voiceRooms.entries()) {
      // Also allow seeing the room the user was explicitly moved into
      const userSockets = findSocketsByUserId(user.id);
      const isInRoom = userSockets.some((s) => s.data.voiceChannelId === channelId);
      if (accessibleVoiceIds.has(channelId) || isInRoom) {
        visible[channelId] = Array.from(peersMap.values());
      }
    }
    return visible;
  }

  function broadcastVoiceState() {
    for (const { socket } of connectedSockets.values()) {
      const user = getSocketUser(socket);
      if (!user) continue;
      socket.emit("voice:state", getVisibleVoiceStateForUser(user));
    }
  }

  function leaveCurrentVoiceChannel(socket, emitUpdate = true) {
    const currentVoiceId = socket.data.voiceChannelId;
    if (!currentVoiceId) return;
    const peersMap = voiceRooms.get(currentVoiceId);
    if (peersMap) {
      peersMap.delete(socket.id);
      for (const peerSocketId of peersMap.keys()) {
        io.to(peerSocketId).emit("voice:peer-left", {
          channelId: currentVoiceId,
          socketId: socket.id,
        });
      }
      if (peersMap.size === 0) {
        voiceRooms.delete(currentVoiceId);
      }
    }
    socket.data.voiceChannelId = null;
    socket.data.forcedVoiceChannelId = null;
    if (emitUpdate) broadcastVoiceState();
  }

  function broadcastOnlineUsers() {
    const activeByUserId = new Map();
    for (const { socket } of connectedSockets.values()) {
      const u = getSocketUser(socket);
      if (!u) continue;
      activeByUserId.set(u.id, store.sanitizeUser(u));
    }
    const allOnline = Array.from(activeByUserId.values());

    // Respect "invisible" presence: hide from regular users, visible to self & Admins
    for (const { socket } of connectedSockets.values()) {
      const viewer = getSocketUser(socket);
      if (!viewer) continue;
      const viewerIsAdmin = store.isUserAdmin(viewer);
      const filtered = allOnline.filter(
        (u) => u.presence !== "invisible" || u.userId === viewer.id || viewerIsAdmin
      );
      socket.emit("users:online", filtered);
    }
  }

  function broadcastPublicUsers() {
    const s = store.getState();
    const pub = s.users.filter((u) => u.status === "active").map(store.sanitizeUser);
    io.emit("users:public", pub);
  }

  function broadcastCustomEmojis() {
    const s = store.getState();
    io.emit("emojis:updated", s.customEmojis || []);
  }

  function notifyAdminsStateRefresh() {
    for (const { socket } of connectedSockets.values()) {
      const u = getSocketUser(socket);
      if (u && store.isUserAdmin(u)) {
        socket.emit("init:state", store.getClientInitStateForUser(u));
      }
    }
  }

  function resyncAllSockets() {
    for (const [sid, { socket }] of Array.from(connectedSockets.entries())) {
      const u = getSocketUser(socket);
      if (!u) {
        leaveCurrentVoiceChannel(socket, false);
        socket.emit("auth:kicked", { reason: "Dein Konto wurde deaktiviert oder entfernt." });
        socket.disconnect(true);
        connectedSockets.delete(sid);
        continue;
      }

      if (socket.data.voiceChannelId) {
        const vch = store.getChannelById(socket.data.voiceChannelId);
        const allowed =
          vch &&
          (store.canAccessChannel(u, vch) || socket.data.forcedVoiceChannelId === vch.id);
        if (!allowed) {
          leaveCurrentVoiceChannel(socket, false);
          socket.emit("voice:force-leave", {
            reason: "Dein Zugriff auf diesen Sprachkanal wurde entzogen.",
          });
        } else {
          const entry = voiceRooms.get(vch.id)?.get(socket.id);
          if (entry) {
            entry.username = u.username;
            entry.color = u.color;
            entry.avatarUrl = u.avatarUrl || null;
          }
        }
      }

      syncSocketRooms(socket, u);
      socket.emit("init:state", store.getClientInitStateForUser(u));
    }
    broadcastOnlineUsers();
    broadcastVoiceState();
  }

  io.use((socket, nextMiddleware) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const token = cookies[COOKIE_NAME] || socket.handshake.auth?.token || null;
    const user = store.getUserBySessionToken(token);
    if (!user) {
      return nextMiddleware(new Error("UNAUTHORIZED"));
    }
    socket.data.userId = user.id;
    nextMiddleware();
  });

  io.on("connection", (socket) => {
    const user = getSocketUser(socket);
    if (!user) {
      socket.disconnect(true);
      return;
    }

    connectedSockets.set(socket.id, { socket, userId: user.id });
    syncSocketRooms(socket, user);

    socket.emit("init:state", store.getClientInitStateForUser(user));
    socket.emit("voice:state", getVisibleVoiceStateForUser(user));
    broadcastOnlineUsers();

    // --- Own Profile & Presence ---
    socket.on("user:update-profile", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.updateOwnProfile(actor.id, payload);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ user: res.user });
    });

    socket.on("user:update-presence", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.updateUserPresence(actor.id, payload);
      if (res.error) return ack?.({ error: res.error });
      for (const s of findSocketsByUserId(actor.id)) {
        s.emit("user:self-updated", res.user);
      }
      broadcastOnlineUsers();
      broadcastPublicUsers();
      ack?.({ user: res.user });
    });

    // --- Custom Emojis ---
    socket.on("emoji:create", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.addCustomEmoji({ ...payload, user: actor });
      if (res.error) return ack?.({ error: res.error });
      broadcastCustomEmojis();
      ack?.({ emoji: res.emoji });
    });

    socket.on("emoji:delete", ({ emojiId } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.deleteCustomEmoji({ emojiId, user: actor });
      if (res.error) return ack?.({ error: res.error });
      broadcastCustomEmojis();
      ack?.({ ok: true });
    });

    // --- Channel CRUD (Master-Admin & Admin) ---
    socket.on("channel:create", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const s = store.getState();
      if (!store.isUserAdmin(actor) && !s.settings.allowMembersCreatePublicChannels) {
        return ack?.({ error: "Nur Admins dürfen neue Channels erstellen." });
      }
      const res = store.createChannel({
        ...payload,
        createdBy: actor.username,
        actorUser: actor,
      });
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ channel: res.channel });
    });

    socket.on("channel:update", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) {
        return ack?.({ error: "Nur Admins dürfen Channels bearbeiten." });
      }
      const res = store.updateChannel(payload);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ channel: res.channel });
    });

    socket.on("channel:delete", ({ channelId } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) {
        return ack?.({ error: "Nur Admins dürfen Channels löschen." });
      }
      const peersMap = voiceRooms.get(channelId);
      if (peersMap) {
        for (const sid of Array.from(peersMap.keys())) {
          const entry = connectedSockets.get(sid);
          if (entry) {
            entry.socket.data.voiceChannelId = null;
            entry.socket.emit("voice:force-leave", {
              reason: "Dieser Sprachkanal wurde gelöscht.",
            });
          }
        }
        voiceRooms.delete(channelId);
      }

      const res = store.deleteChannel(channelId);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ ok: true });
    });

    // --- Messages ---
    socket.on("message:send", ({ channelId, text, image, attachments, replyTo } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.addMessage({ channelId, user: actor, text, image, attachments, replyTo });
      if (res.error) return ack?.({ error: res.error });
      io.to(`ch:${channelId}`).emit("message:new", res.message);
      ack?.({ message: res.message });
    });

    socket.on("message:delete", ({ channelId, messageId } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.deleteMessage({ channelId, messageId, user: actor });
      if (res.error) return ack?.({ error: res.error });
      io.to(`ch:${channelId}`).emit("message:deleted", res);
      ack?.({ ok: true });
    });

    socket.on("message:react", ({ channelId, messageId, emoji } = {}) => {
      const actor = getSocketUser(socket);
      if (!actor) return;
      const res = store.toggleReaction({ channelId, messageId, emoji, user: actor });
      if (!res.error && res.message) {
        io.to(`ch:${channelId}`).emit("message:updated", res.message);
      }
    });

    socket.on("typing:start", ({ channelId } = {}) => {
      const actor = getSocketUser(socket);
      const ch = store.getChannelById(channelId);
      if (!actor || !ch || !store.canAccessChannel(actor, ch)) return;
      socket.to(`ch:${channelId}`).emit("typing:update", {
        channelId,
        userId: actor.id,
        username: actor.username,
        isTyping: true,
      });
    });

    socket.on("typing:stop", ({ channelId } = {}) => {
      const actor = getSocketUser(socket);
      if (!actor || !channelId) return;
      socket.to(`ch:${channelId}`).emit("typing:update", {
        channelId,
        userId: actor.id,
        username: actor.username,
        isTyping: false,
      });
    });

    // --- Voice Channels (WebRTC Mesh Signaling) ---
    socket.on(
      "voice:join",
      ({ channelId, muted = false, deafened = false, listenOnly = false } = {}, ack) => {
        const actor = getSocketUser(socket);
        if (!actor) return ack?.({ error: "Nicht angemeldet." });

        const ch = store.getChannelById(channelId);
        if (!ch || ch.type !== "voice") {
          return ack?.({ error: "Sprachkanal existiert nicht." });
        }
        const allowed =
          store.canAccessChannel(actor, ch) || socket.data.forcedVoiceChannelId === channelId;
        if (!allowed) {
          return ack?.({ error: "Du hast keine Berechtigung für diesen Sprachkanal." });
        }

        const preserveForced = socket.data.forcedVoiceChannelId === channelId;
        if (socket.data.voiceChannelId && socket.data.voiceChannelId !== channelId) {
          leaveCurrentVoiceChannel(socket, false);
        }
        if (preserveForced) {
          socket.data.forcedVoiceChannelId = channelId;
        }

        if (!voiceRooms.has(channelId)) {
          voiceRooms.set(channelId, new Map());
        }
        const peersMap = voiceRooms.get(channelId);
        const existingPeers = Array.from(peersMap.values()).filter(
          (p) => p.socketId !== socket.id
        );

        const isServerMuted = serverMutedUsers.has(actor.id);

        const selfEntry = {
          socketId: socket.id,
          userId: actor.id,
          username: actor.username,
          color: actor.color || "#5865f2",
          avatarUrl: actor.avatarUrl || null,
          muted: Boolean(muted || listenOnly || isServerMuted),
          serverMuted: isServerMuted,
          deafened: Boolean(deafened),
          listenOnly: Boolean(listenOnly),
          speaking: false,
        };
        peersMap.set(socket.id, selfEntry);
        socket.data.voiceChannelId = channelId;

        for (const peer of existingPeers) {
          io.to(peer.socketId).emit("voice:peer-joined", {
            channelId,
            peer: selfEntry,
          });
        }

        broadcastVoiceState();
        ack?.({
          ok: true,
          channelId,
          peers: existingPeers,
          selfSocketId: socket.id,
          serverMuted: isServerMuted,
        });
      }
    );

    socket.on("voice:leave", (ack) => {
      leaveCurrentVoiceChannel(socket, true);
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("voice:media-state", ({ muted, deafened, speaking, listenOnly } = {}) => {
      const channelId = socket.data.voiceChannelId;
      if (!channelId) return;
      const entry = voiceRooms.get(channelId)?.get(socket.id);
      if (!entry) return;
      if (typeof deafened === "boolean") entry.deafened = deafened;
      if (typeof listenOnly === "boolean") entry.listenOnly = listenOnly;
      if (entry.serverMuted) {
        entry.muted = true;
        entry.speaking = false;
      } else {
        if (typeof muted === "boolean") entry.muted = muted;
        if (typeof speaking === "boolean") entry.speaking = speaking;
      }
      broadcastVoiceState();
    });

    socket.on("voice:signal", ({ targetSocketId, signal } = {}) => {
      const channelId = socket.data.voiceChannelId;
      if (!channelId || !targetSocketId || !signal) return;
      const peersMap = voiceRooms.get(channelId);
      if (!peersMap || !peersMap.has(socket.id) || !peersMap.has(targetSocketId)) return;

      const sender = peersMap.get(socket.id);
      io.to(targetSocketId).emit("voice:signal", {
        channelId,
        fromSocketId: socket.id,
        fromPeer: sender,
        signal,
      });
    });

    // --- Discord-Style Moderation (Master-Admin & Admin) ---
    socket.on("mod:kick", ({ targetUserId, reason } = {}, ack) => {
      const actor = getSocketUser(socket);
      const target = store.getUserById(targetUserId);
      if (!actor || !target || !store.canModerate(actor, target)) {
        return ack?.({ error: "Keine Berechtigung, diesen Benutzer zu kicken." });
      }

      const cleanReason = String(reason || "").trim().slice(0, 140);
      const msg = cleanReason
        ? `Du wurdest von ${actor.username} gekickt: ${cleanReason}`
        : `Du wurdest von ${actor.username} vom Server gekickt.`;

      store.revokeAllUserSessions(target.id);
      const targetSockets = findSocketsByUserId(target.id);
      for (const ts of targetSockets) {
        leaveCurrentVoiceChannel(ts, false);
        ts.emit("auth:kicked", { reason: msg });
        ts.disconnect(true);
        connectedSockets.delete(ts.id);
      }

      broadcastOnlineUsers();
      broadcastVoiceState();
      ack?.({ ok: true });
    });

    socket.on("mod:voice-mute", ({ targetUserId, muted } = {}, ack) => {
      const actor = getSocketUser(socket);
      const target = store.getUserById(targetUserId);
      if (!actor || !target || !store.canModerate(actor, target)) {
        return ack?.({ error: "Keine Berechtigung, diesen Benutzer stummzuschalten." });
      }

      const nextServerMuted = Boolean(muted);
      if (nextServerMuted) serverMutedUsers.add(target.id);
      else serverMutedUsers.delete(target.id);

      const targetSockets = findSocketsByUserId(target.id);
      for (const ts of targetSockets) {
        const vChId = ts.data.voiceChannelId;
        if (vChId) {
          const entry = voiceRooms.get(vChId)?.get(ts.id);
          if (entry) {
            entry.serverMuted = nextServerMuted;
            entry.muted = nextServerMuted ? true : entry.listenOnly;
            if (nextServerMuted) entry.speaking = false;
          }
          ts.emit("voice:server-muted", {
            muted: nextServerMuted,
            byUsername: actor.username,
          });
        }
      }

      broadcastVoiceState();
      ack?.({ ok: true, serverMuted: nextServerMuted });
    });

    socket.on("mod:voice-disconnect", ({ targetUserId } = {}, ack) => {
      const actor = getSocketUser(socket);
      const target = store.getUserById(targetUserId);
      if (!actor || !target || !store.canModerate(actor, target)) {
        return ack?.({ error: "Keine Berechtigung für diese Aktion." });
      }

      const targetSockets = findSocketsByUserId(target.id);
      let foundInVoice = false;
      for (const ts of targetSockets) {
        if (ts.data.voiceChannelId) {
          foundInVoice = true;
          leaveCurrentVoiceChannel(ts, false);
          ts.emit("voice:force-leave", {
            reason: `Du wurdest von ${actor.username} aus dem Sprachkanal getrennt.`,
          });
        }
      }
      if (!foundInVoice) {
        return ack?.({ error: "Benutzer befindet sich in keinem Sprachkanal." });
      }
      broadcastVoiceState();
      ack?.({ ok: true });
    });

    socket.on("mod:voice-move", ({ targetUserId, targetChannelId } = {}, ack) => {
      const actor = getSocketUser(socket);
      const target = store.getUserById(targetUserId);
      const destChannel = store.getChannelById(targetChannelId);
      if (!actor || !target || !store.canModerate(actor, target)) {
        return ack?.({ error: "Keine Berechtigung, diesen Benutzer zu verschieben." });
      }
      if (!destChannel || destChannel.type !== "voice") {
        return ack?.({ error: "Ziel-Sprachkanal existiert nicht." });
      }

      const targetSockets = findSocketsByUserId(target.id);
      const activeVoiceSocket = targetSockets.find((ts) => Boolean(ts.data.voiceChannelId));
      if (!activeVoiceSocket) {
        return ack?.({ error: `${target.username} befindet sich aktuell in keinem Sprachkanal.` });
      }
      if (activeVoiceSocket.data.voiceChannelId === targetChannelId) {
        return ack?.({ error: `${target.username} ist bereits in „${destChannel.name}“.` });
      }

      // Grant server-authorized temporary access to target voice channel so join succeeds cleanly
      activeVoiceSocket.data.forcedVoiceChannelId = targetChannelId;
      activeVoiceSocket.emit("voice:moved", {
        targetChannelId,
        targetChannelName: destChannel.name,
        byUsername: actor.username,
      });

      ack?.({ ok: true });
    });

    // --- Admin & Master-Admin Panel Controls ---
    socket.on("role:create", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.createRole(payload);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ role: res.role });
    });

    socket.on("role:delete", ({ roleId } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.deleteRole(roleId);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ ok: true });
    });

    socket.on("admin:user-create", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.adminCreateUser(actor, payload);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ user: res.user });
    });

    socket.on("admin:user-roles", ({ userId, roleIds } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.adminUpdateUserRoles(actor, userId, roleIds);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ user: res.user });
    });

    socket.on("admin:user-status", ({ userId, status } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.adminSetUserStatus(actor, userId, status);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ user: res.user });
    });

    socket.on("admin:user-reset-password", ({ userId, newPassword } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.adminResetPassword(actor, userId, newPassword);
      if (res.error) return ack?.({ error: res.error });
      ack?.({ ok: true });
    });

    socket.on("admin:user-delete", ({ userId } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !store.isUserAdmin(actor)) return ack?.({ error: "Nur für Admins." });
      const res = store.adminDeleteUser(actor, userId);
      if (res.error) return ack?.({ error: res.error });
      resyncAllSockets();
      ack?.({ ok: true });
    });

    socket.on("admin:settings-update", (payload = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor || !actor.isMasterAdmin) {
        return ack?.({ error: "Globale Sicherheitseinstellungen kann nur der Master-Admin ändern." });
      }
      const res = store.updateSettings(payload);
      resyncAllSockets();
      ack?.({ settings: res.settings });
    });

    socket.on("disconnect", () => {
      if (socket.data.userId) {
        socket.broadcast.emit("typing:clear-user", { userId: socket.data.userId });
      }
      leaveCurrentVoiceChannel(socket, true);
      connectedSockets.delete(socket.id);
      broadcastOnlineUsers();
    });
  });

  const httpRedirectServer = http.createServer((req, res) => {
    const parsedUrl = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && parsedUrl.pathname === "/api/ca-cert") {
      return serveCaCert(res);
    }
    const rawHost = String(req.headers.host || "localhost").split(":")[0];
    const target = `https://${rawHost}:${HTTPS_PORT}${req.url || "/"}`;
    res.writeHead(302, { Location: target });
    res.end();
  });

  httpRedirectServer.on("error", (err) => {
    console.warn(
      `[HTTP] Weiterleitung auf Port ${HTTP_PORT} übersprungen (${err.code}). HTTPS läuft normal auf Port ${HTTPS_PORT}.`
    );
  });

  httpRedirectServer.listen(HTTP_PORT, HOSTNAME);

  httpsServer.listen(HTTPS_PORT, HOSTNAME, async () => {
    const ifaces = getLanInterfaces(HTTPS_PORT, "https");
    const primary = ifaces[0];

    console.log("");
    console.log("============================================================");
    console.log("  HR inter ComLab v5.1 — Unlimited Files, Video, Code & Link Previews");
    console.log("============================================================");
    console.log(`  Lokal auf diesem PC : https://localhost:${HTTPS_PORT}`);
    console.log(`  HTTP-Weiterleitung  : http://localhost:${HTTP_PORT} -> HTTPS`);
    for (const iface of ifaces) {
      const tag = iface.preferred ? " (Empfohlen)" : "";
      console.log(`  Im Netzwerk (LAN)   : ${iface.url} [${iface.name}]${tag}`);
    }
    console.log("------------------------------------------------------------");
    console.log("  QR-Code für Smartphones im selben WLAN:");
    if (primary) {
      const qrAscii = await renderTerminalQR(primary.url);
      if (qrAscii) console.log(qrAscii);
    }
    console.log("  Beenden mit Strg + C");
    console.log("============================================================");
    console.log("");
  });
});
