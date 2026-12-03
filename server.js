const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { parse } = require("url");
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

const UPLOAD_LIMITS = {
  image: 15 * 1024 * 1024, // 15 MB
  avatar: 5 * 1024 * 1024, // 5 MB
  emoji: 2 * 1024 * 1024,  // 2 MB
};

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

function handleUpload(req, res) {
  const token = getSessionTokenFromReq(req);
  const user = store.getUserBySessionToken(token);
  if (!user) {
    return sendJson(res, 401, { error: "Nicht angemeldet." });
  }

  const rawKind = String(req.headers["x-upload-kind"] || "image").toLowerCase();
  const kind = UPLOAD_LIMITS[rawKind] ? rawKind : "image";
  const maxBytes = UPLOAD_LIMITS[kind];

  if (kind === "image") {
    const channelId = String(req.headers["x-channel-id"] || "");
    if (channelId) {
      const ch = store.getChannelById(channelId);
      if (!ch || !store.canAccessChannel(user, ch)) {
        return sendJson(res, 403, { error: "Keine Berechtigung für diesen Channel." });
      }
    }
  }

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
    if (totalBytes > maxBytes) {
      aborted = true;
      const mb = Math.round(maxBytes / (1024 * 1024));
      sendJson(res, 413, {
        error: `Datei ist zu groß (maximal ${mb} MB erlaubt).`,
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
      const prefix = kind === "avatar" ? "avatar-" : kind === "emoji" ? "emoji-" : "";
      const filename = `${prefix}${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
      const targetPath = path.join(store.UPLOADS_DIR, filename);
      fs.writeFileSync(targetPath, buffer);

      return sendJson(res, 200, {
        url: `/api/uploads/${filename}`,
        filename,
        originalName: rawOrigName.slice(0, 120),
        size: buffer.length,
        mimeType: contentType,
        kind,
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

  const ext = path.extname(safeName).toLowerCase();
  const mime = EXT_TO_MIME[ext] || "application/octet-stream";

  res.writeHead(200, {
    "Content-Type": mime,
    "Cache-Control": "private, max-age=86400",
  });
  fs.createReadStream(fullPath).pipe(res);
}

app.prepare().then(async () => {
  const httpsServer = https.createServer(
    { key: tlsOptions.key, cert: tlsOptions.cert },
    async (req, res) => {
      try {
        const parsedUrl = parse(req.url, true);
        const pathname = parsedUrl.pathname || "/";

        if (req.method === "GET" && pathname === "/api/health") {
          return sendJson(res, 200, {
            ok: true,
            https: true,
            version: "5.0.0",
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
          return handleServeUpload(req, res, pathname);
        }

        await handle(req, res, parsedUrl);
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
    socket.on("message:send", ({ channelId, text, image, replyTo } = {}, ack) => {
      const actor = getSocketUser(socket);
      if (!actor) return ack?.({ error: "Nicht angemeldet." });
      const res = store.addMessage({ channelId, user: actor, text, image, replyTo });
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
    const parsedUrl = parse(req.url || "/", true);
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
    console.log("  HR inter ComLab v5 — HTTPS, Voice, Moderation & Custom Emojis");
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
