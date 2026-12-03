const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { parse } = require("url");
const next = require("next");
const { Server } = require("socket.io");

const store = require("./lib/store");
const { getNetworkInfoWithQR, getLanInterfaces, renderTerminalQR } = require("./lib/network");

const dev = process.env.NODE_ENV !== "production";
const HOSTNAME = "0.0.0.0";
const PORT = parseInt(process.env.PORT || "3000", 10);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_MIME = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

const EXT_TO_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

store.loadStore();

const app = next({ dev, hostname: HOSTNAME, port: PORT });
const handle = app.getRequestHandler();

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function handleUpload(req, res) {
  const contentType = String(req.headers["content-type"] || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const ext = ALLOWED_MIME[contentType];

  if (!ext) {
    return sendJson(res, 400, {
      error: "Nur Bilder (PNG, JPG, GIF, WEBP) werden unterstützt.",
    });
  }

  let rawOrigName = `bild.${ext}`;
  if (req.headers["x-file-name"]) {
    try {
      rawOrigName = decodeURIComponent(String(req.headers["x-file-name"]));
    } catch (_) {}
  }

  const chunks = [];
  let totalBytes = 0;
  let aborted = false;

  req.on("data", (chunk) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > MAX_UPLOAD_BYTES) {
      aborted = true;
      sendJson(res, 413, {
        error: "Bild ist zu groß (maximal 15 MB erlaubt).",
      });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });

  req.on("end", () => {
    if (aborted) return;
    try {
      const buffer = Buffer.concat(chunks);
      if (buffer.length === 0) {
        return sendJson(res, 400, { error: "Leere Datei erhalten." });
      }
      const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
      const targetPath = path.join(store.UPLOADS_DIR, filename);
      fs.writeFileSync(targetPath, buffer);

      return sendJson(res, 200, {
        url: `/api/uploads/${filename}`,
        filename,
        originalName: rawOrigName.slice(0, 120),
        size: buffer.length,
        mimeType: contentType,
      });
    } catch (err) {
      console.error("[Upload] Fehler:", err);
      return sendJson(res, 500, { error: "Upload konnte nicht gespeichert werden." });
    }
  });

  req.on("error", () => {
    if (!aborted) {
      sendJson(res, 500, { error: "Fehler beim Empfangen der Datei." });
    }
  });
}

function handleServeUpload(req, res, pathname) {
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

  const ext = path.extname(safeName).toLowerCase();
  const mime = EXT_TO_MIME[ext] || "application/octet-stream";

  res.writeHead(200, {
    "Content-Type": mime,
    "Cache-Control": "public, max-age=31536000, immutable",
  });
  fs.createReadStream(fullPath).pipe(res);
}

app.prepare().then(async () => {
  const httpServer = http.createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      const pathname = parsedUrl.pathname || "/";

      if (req.method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, { ok: true, uptime: Math.round(process.uptime()) });
      }

      if (req.method === "GET" && pathname === "/api/network-info") {
        const info = await getNetworkInfoWithQR(PORT);
        return sendJson(res, 200, info);
      }

      if (req.method === "POST" && pathname === "/api/upload") {
        return handleUpload(req, res);
      }

      if (req.method === "GET" && pathname.startsWith("/api/uploads/")) {
        return handleServeUpload(req, res, pathname);
      }

      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error("[HTTP] Fehler:", err);
      res.statusCode = 500;
      res.end("Interner Serverfehler");
    }
  });

  const io = new Server(httpServer, {
    cors: { origin: "*" },
    maxHttpBufferSize: 1e7,
  });

  const onlineUsers = new Map(); // socket.id -> { socketId, userId, username, color }

  function broadcastOnlineUsers() {
    // Deduplicate by userId in case someone has 2 tabs open
    const byUserId = new Map();
    for (const u of onlineUsers.values()) {
      byUserId.set(u.userId, {
        userId: u.userId,
        username: u.username,
        color: u.color,
      });
    }
    io.emit("users:online", Array.from(byUserId.values()));
  }

  io.on("connection", (socket) => {
    socket.on("user:join", ({ userId, username, color } = {}) => {
      const safeUserId = String(userId || socket.id).slice(0, 64);
      const safeName = String(username || "Gast").trim().slice(0, 32) || "Gast";
      const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#5865f2";

      socket.data.userId = safeUserId;
      socket.data.username = safeName;
      socket.data.color = safeColor;

      onlineUsers.set(socket.id, {
        socketId: socket.id,
        userId: safeUserId,
        username: safeName,
        color: safeColor,
      });

      socket.emit("init:state", store.getClientInitState());
      broadcastOnlineUsers();
    });

    socket.on("user:update", ({ username, color } = {}) => {
      const existing = onlineUsers.get(socket.id);
      if (!existing) return;
      const safeName = String(username || existing.username).trim().slice(0, 32) || existing.username;
      const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : existing.color;
      existing.username = safeName;
      existing.color = safeColor;
      socket.data.username = safeName;
      socket.data.color = safeColor;
      broadcastOnlineUsers();
    });

    socket.on("channel:create", ({ name, topic } = {}, ack) => {
      const result = store.createChannel({
        name,
        topic,
        createdBy: socket.data.username || "Gast",
      });
      if (result.error) {
        if (typeof ack === "function") ack({ error: result.error });
        return;
      }
      io.emit("channel:created", result.channel);
      if (typeof ack === "function") ack({ channel: result.channel });
    });

    socket.on("channel:delete", ({ channelId } = {}, ack) => {
      const result = store.deleteChannel(channelId);
      if (result.error) {
        if (typeof ack === "function") ack({ error: result.error });
        return;
      }
      io.emit("channel:deleted", { channelId: result.deletedId });
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("message:send", ({ channelId, text, image, replyTo } = {}, ack) => {
      const result = store.addMessage({
        channelId,
        userId: socket.data.userId || socket.id,
        username: socket.data.username || "Gast",
        color: socket.data.color || "#5865f2",
        text,
        image,
        replyTo,
      });
      if (result.error) {
        if (typeof ack === "function") ack({ error: result.error });
        return;
      }
      io.emit("message:new", result.message);
      if (typeof ack === "function") ack({ message: result.message });
    });

    socket.on("message:delete", ({ channelId, messageId } = {}, ack) => {
      const result = store.deleteMessage({
        channelId,
        messageId,
        userId: socket.data.userId || socket.id,
      });
      if (result.error) {
        if (typeof ack === "function") ack({ error: result.error });
        return;
      }
      io.emit("message:deleted", result);
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("message:react", ({ channelId, messageId, emoji } = {}) => {
      const result = store.toggleReaction({
        channelId,
        messageId,
        emoji,
        userId: socket.data.userId || socket.id,
        username: socket.data.username || "Gast",
      });
      if (!result.error && result.message) {
        io.emit("message:updated", result.message);
      }
    });

    socket.on("typing:start", ({ channelId } = {}) => {
      if (!channelId || !socket.data.username) return;
      socket.broadcast.emit("typing:update", {
        channelId,
        userId: socket.data.userId,
        username: socket.data.username,
        isTyping: true,
      });
    });

    socket.on("typing:stop", ({ channelId } = {}) => {
      if (!channelId || !socket.data.userId) return;
      socket.broadcast.emit("typing:update", {
        channelId,
        userId: socket.data.userId,
        username: socket.data.username,
        isTyping: false,
      });
    });

    socket.on("disconnect", () => {
      if (socket.data.userId) {
        socket.broadcast.emit("typing:clear-user", { userId: socket.data.userId });
      }
      onlineUsers.delete(socket.id);
      broadcastOnlineUsers();
    });
  });

  httpServer.listen(PORT, HOSTNAME, async () => {
    const ifaces = getLanInterfaces(PORT);
    const primary = ifaces[0];

    console.log("");
    console.log("============================================================");
    console.log("  HR inter ComLab - Interner Netzwerk-Chat läuft!");
    console.log("============================================================");
    console.log(`  Lokal auf diesem PC : http://localhost:${PORT}`);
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
