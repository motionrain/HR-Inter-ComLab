const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = path.join(__dirname, "..", "data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const STORE_FILE = path.join(DATA_DIR, "store.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");

const MAX_MESSAGES_PER_CHANNEL = 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 Tage
const VALID_PRESENCES = ["online", "away", "busy", "dnd", "invisible"];
const WELCOME_TEXT =
  "Willkommen bei Hans Richters - HR inter ComLab! Alle Nachrichten und Bilder bleiben zu 100 % lokal auf diesem Gerät. Klicke oben rechts auf „Teilen / QR“, um weitere Geräte im WLAN einzuladen.";

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function hashPassword(password, salt = null) {
  const actualSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), actualSalt, 64).toString("hex");
  return { salt: actualSalt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expectedBuf = Buffer.from(expectedHash, "hex");
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch (_) {
    return false;
  }
}

function getDefaultRoles() {
  return [
    {
      id: "master-admin",
      name: "Master-Admin",
      color: "#f0b232",
      isSystem: true,
      isMaster: true,
    },
    {
      id: "admin",
      name: "Admin",
      color: "#ef4444",
      isSystem: true,
      isAdmin: true,
    },
    {
      id: "mitglied",
      name: "Mitglied",
      color: "#5865f2",
      isSystem: true,
      isDefault: true,
    },
    {
      id: "team",
      name: "Team",
      color: "#23a559",
      isSystem: false,
    },
    {
      id: "technik",
      name: "Technik",
      color: "#0ea5e9",
      isSystem: false,
    },
  ];
}

function getDefaultVoiceChannels(now) {
  return [
    {
      id: "voice-allgemein",
      name: "Allgemein-Talk",
      type: "voice",
      topic: "Offener lokaler Sprachkanal für alle im Netzwerk",
      color: null,
      isPrivate: false,
      allowedRoleIds: [],
      allowedUserIds: [],
      createdAt: now,
      createdBy: "System",
    },
    {
      id: "voice-team",
      name: "Team-Funk",
      type: "voice",
      topic: "Privater Sprachkanal für Team & Admins",
      color: "#22c55e",
      isPrivate: true,
      allowedRoleIds: ["team"],
      allowedUserIds: [],
      createdAt: now,
      createdBy: "System",
    },
  ];
}

function getDefaultData() {
  const now = new Date().toISOString();
  return {
    schemaVersion: 5,
    serverName: "HR inter ComLab",
    settings: {
      allowRegistration: true,
      requireApproval: false,
      allowMembersCreatePublicChannels: false,
    },
    roles: getDefaultRoles(),
    users: [],
    customEmojis: [],
    channels: [
      {
        id: "allgemein",
        name: "allgemein",
        type: "text",
        topic: "Hauptchat für alle im lokalen Netzwerk",
        color: null,
        isPrivate: false,
        allowedRoleIds: [],
        allowedUserIds: [],
        createdAt: now,
        createdBy: "System",
      },
      {
        id: "ankuendigungen",
        name: "ankündigungen",
        type: "text",
        topic: "Wichtige Infos, Termine & Updates",
        color: "#f97316",
        isPrivate: false,
        allowedRoleIds: [],
        allowedUserIds: [],
        createdAt: now,
        createdBy: "System",
      },
      {
        id: "bilder-und-medien",
        name: "bilder-und-medien",
        type: "text",
        topic: "Fotos, Screenshots und lustige Bilder teilen",
        color: null,
        isPrivate: false,
        allowedRoleIds: [],
        allowedUserIds: [],
        createdAt: now,
        createdBy: "System",
      },
      {
        id: "off-topic",
        name: "off-topic",
        type: "text",
        topic: "Alles andere und lockerer Plausch",
        color: null,
        isPrivate: false,
        allowedRoleIds: [],
        allowedUserIds: [],
        createdAt: now,
        createdBy: "System",
      },
      ...getDefaultVoiceChannels(now),
    ],
    messages: {
      allgemein: [
        {
          id: "welcome-1",
          channelId: "allgemein",
          userId: "system",
          username: "HR inter ComLab",
          color: "#5865f2",
          avatarUrl: null,
          isMasterAdmin: false,
          isAdmin: false,
          text: WELCOME_TEXT,
          image: null,
          replyTo: null,
          reactions: { "👋": [{ userId: "system", username: "HR inter ComLab" }] },
          createdAt: now,
        },
      ],
      ankuendigungen: [],
      "bilder-und-medien": [],
      "off-topic": [],
    },
  };
}

let state = null;
let sessions = {}; // token -> { userId, createdAt }

function loadSessions() {
  ensureDirs();
  if (fs.existsSync(SESSIONS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SESSIONS_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        const now = Date.now();
        sessions = {};
        for (const [token, info] of Object.entries(parsed)) {
          if (info && info.userId && now - (info.createdAt || 0) < SESSION_TTL_MS) {
            sessions[token] = info;
          }
        }
        return;
      }
    } catch (_) {}
  }
  sessions = {};
}

function saveSessions() {
  ensureDirs();
  const tmp = SESSIONS_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(sessions, null, 2), "utf8");
  fs.renameSync(tmp, SESSIONS_FILE);
}

function migrateStateIfNeeded(s) {
  let changed = false;
  const now = new Date().toISOString();

  if (!s.serverName) {
    s.serverName = "HR inter ComLab";
    changed = true;
  }

  if (!s.settings || typeof s.settings !== "object") {
    s.settings = {
      allowRegistration: true,
      requireApproval: false,
      allowMembersCreatePublicChannels: false,
    };
    changed = true;
  } else {
    if (typeof s.settings.allowRegistration !== "boolean") {
      s.settings.allowRegistration = true;
      changed = true;
    }
    if (typeof s.settings.requireApproval !== "boolean") {
      s.settings.requireApproval = false;
      changed = true;
    }
    if (typeof s.settings.allowMembersCreatePublicChannels !== "boolean") {
      s.settings.allowMembersCreatePublicChannels = false;
      changed = true;
    }
  }

  const defRoles = getDefaultRoles();
  if (!Array.isArray(s.roles) || s.roles.length === 0) {
    s.roles = defRoles;
    changed = true;
  } else {
    if (!s.roles.some((r) => r.id === "master-admin")) {
      s.roles.unshift(defRoles[0]);
      changed = true;
    }
    if (!s.roles.some((r) => r.id === "admin")) {
      const masterIdx = s.roles.findIndex((r) => r.id === "master-admin");
      s.roles.splice(masterIdx >= 0 ? masterIdx + 1 : 0, 0, defRoles[1]);
      changed = true;
    }
    if (!s.roles.some((r) => r.id === "mitglied")) {
      s.roles.push(defRoles[2]);
      changed = true;
    }
  }

  if (!Array.isArray(s.users)) {
    s.users = [];
    changed = true;
  }

  for (const u of s.users) {
    if (u.avatarUrl === undefined) {
      u.avatarUrl = null;
      changed = true;
    }
    if (typeof u.jobTitle !== "string") {
      u.jobTitle = "";
      changed = true;
    }
    if (typeof u.dailyQuote !== "string") {
      u.dailyQuote = "";
      changed = true;
    }
    if (typeof u.bio !== "string") {
      u.bio = "";
      changed = true;
    }
    if (!VALID_PRESENCES.includes(u.presence)) {
      u.presence = "online";
      changed = true;
    }
    if (typeof u.customStatus !== "string") {
      u.customStatus = "";
      changed = true;
    }
  }

  if (!Array.isArray(s.customEmojis)) {
    s.customEmojis = [];
    changed = true;
  }

  if (!Array.isArray(s.channels)) {
    s.channels = getDefaultData().channels;
    changed = true;
  }

  for (const ch of s.channels) {
    if (!ch.type) {
      ch.type = "text";
      changed = true;
    }
    if (ch.color === undefined) {
      ch.color = null;
      changed = true;
    }
    if (typeof ch.isPrivate !== "boolean") {
      ch.isPrivate = false;
      changed = true;
    }
    if (!Array.isArray(ch.allowedRoleIds)) {
      ch.allowedRoleIds = [];
      changed = true;
    }
    if (!Array.isArray(ch.allowedUserIds)) {
      ch.allowedUserIds = [];
      changed = true;
    }
  }

  if (!s.channels.some((c) => c.type === "voice")) {
    s.channels.push(...getDefaultVoiceChannels(now));
    changed = true;
  }

  if (!s.messages || typeof s.messages !== "object") {
    s.messages = {};
    changed = true;
  }

  if (Array.isArray(s.messages.allgemein)) {
    const welcomeMsg = s.messages.allgemein.find((m) => m.id === "welcome-1");
    if (welcomeMsg && welcomeMsg.text !== WELCOME_TEXT) {
      welcomeMsg.text = WELCOME_TEXT;
      changed = true;
    }
  }

  if (s.schemaVersion !== 5) {
    s.schemaVersion = 5;
    changed = true;
  }

  return changed;
}

function loadStore() {
  ensureDirs();
  loadSessions();
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.channels) && parsed.messages) {
        state = parsed;
        if (migrateStateIfNeeded(state)) {
          saveStore();
        }
        return state;
      }
    } catch (err) {
      console.error("[Store] Fehler beim Laden von store.json, erstelle Backup:", err.message);
      try {
        fs.copyFileSync(STORE_FILE, STORE_FILE + ".bak." + Date.now());
      } catch (_) {}
    }
  }
  state = getDefaultData();
  saveStore();
  return state;
}

function saveStore() {
  ensureDirs();
  const tmpFile = STORE_FILE + ".tmp";
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpFile, STORE_FILE);
}

function getState() {
  if (!state) loadStore();
  return state;
}

function isUserAdmin(user) {
  if (!user) return false;
  return Boolean(
    user.isMasterAdmin || (Array.isArray(user.roleIds) && user.roleIds.includes("admin"))
  );
}

function canModerate(actor, target) {
  if (!actor || !target) return false;
  if (actor.status !== "active") return false;
  if (actor.id === target.id) return false;
  if (target.isMasterAdmin) return false;
  if (actor.isMasterAdmin) return true;
  if (isUserAdmin(actor) && !isUserAdmin(target)) return true;
  return false;
}

function sanitizeUser(u) {
  if (!u) return null;
  const roleIds = Array.isArray(u.roleIds) ? u.roleIds : [];
  return {
    id: u.id,
    userId: u.id,
    username: u.username,
    color: u.color || "#5865f2",
    avatarUrl: u.avatarUrl || null,
    jobTitle: u.jobTitle || "",
    dailyQuote: u.dailyQuote || "",
    bio: u.bio || "",
    presence: VALID_PRESENCES.includes(u.presence) ? u.presence : "online",
    customStatus: u.customStatus || "",
    roleIds,
    isMasterAdmin: Boolean(u.isMasterAdmin),
    isAdmin: Boolean(u.isMasterAdmin || roleIds.includes("admin")),
    status: u.status || "active",
    createdAt: u.createdAt,
  };
}

function getUserById(userId) {
  const s = getState();
  return s.users.find((u) => u.id === userId) || null;
}

function needsSetup() {
  const s = getState();
  return !s.users.some((u) => u.isMasterAdmin);
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions[token] = { userId, createdAt: Date.now() };
  saveSessions();
  return token;
}

function getUserBySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const sess = sessions[token];
  if (!sess) return null;
  if (Date.now() - sess.createdAt > SESSION_TTL_MS) {
    delete sessions[token];
    saveSessions();
    return null;
  }
  const user = getUserById(sess.userId);
  if (!user || user.status !== "active") {
    return null;
  }
  return user;
}

function deleteSession(token) {
  if (token && sessions[token]) {
    delete sessions[token];
    saveSessions();
  }
}

function revokeAllUserSessions(userId) {
  let changed = false;
  for (const [token, info] of Object.entries(sessions)) {
    if (info.userId === userId) {
      delete sessions[token];
      changed = true;
    }
  }
  if (changed) saveSessions();
}

function removeUploadedFileByUrl(url) {
  if (!url || typeof url !== "string" || !url.startsWith("/api/uploads/")) return;
  const safeName = path.basename(url.replace("/api/uploads/", ""));
  if (!safeName) return;
  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch (_) {}
  }
}

// --- Auth & User Management ---

function validateCredentials(username, password) {
  const cleanName = String(username || "").trim().slice(0, 32);
  if (cleanName.length < 2) {
    return { error: "Benutzername muss mindestens 2 Zeichen lang sein." };
  }
  if (!password || String(password).length < 4) {
    return { error: "Passwort muss mindestens 4 Zeichen lang sein." };
  }
  return { cleanName, password: String(password) };
}

function setupMasterAdmin({ username, password, color }) {
  const s = getState();
  if (!needsSetup()) {
    return { error: "Ein Master-Admin wurde bereits eingerichtet." };
  }
  const v = validateCredentials(username, password);
  if (v.error) return v;

  const { salt, hash } = hashPassword(v.password);
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#5865f2";

  const user = {
    id: `u_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    username: v.cleanName,
    usernameLower: v.cleanName.toLowerCase(),
    passwordHash: hash,
    salt,
    color: safeColor,
    avatarUrl: null,
    jobTitle: "",
    dailyQuote: "",
    bio: "",
    presence: "online",
    customStatus: "",
    roleIds: ["master-admin", "mitglied"],
    isMasterAdmin: true,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  s.users.push(user);
  saveStore();

  const token = createSession(user.id);
  return { user: sanitizeUser(user), token };
}

function registerUser({ username, password, color }) {
  const s = getState();
  if (needsSetup()) {
    return { error: "Bitte zuerst den Master-Admin einrichten." };
  }
  if (!s.settings.allowRegistration) {
    return {
      error:
        "Die Selbstregistrierung wurde vom Master-Admin deaktiviert. Bitte wende dich an den Admin.",
    };
  }
  const v = validateCredentials(username, password);
  if (v.error) return v;

  const lower = v.cleanName.toLowerCase();
  if (s.users.some((u) => u.usernameLower === lower)) {
    return { error: "Dieser Benutzername ist bereits vergeben." };
  }

  const { salt, hash } = hashPassword(v.password);
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#5865f2";
  const status = s.settings.requireApproval ? "pending" : "active";

  const user = {
    id: `u_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    username: v.cleanName,
    usernameLower: lower,
    passwordHash: hash,
    salt,
    color: safeColor,
    avatarUrl: null,
    jobTitle: "",
    dailyQuote: "",
    bio: "",
    presence: "online",
    customStatus: "",
    roleIds: ["mitglied"],
    isMasterAdmin: false,
    status,
    createdAt: new Date().toISOString(),
  };

  s.users.push(user);
  saveStore();

  if (status === "pending") {
    return { pending: true, user: sanitizeUser(user) };
  }
  const token = createSession(user.id);
  return { user: sanitizeUser(user), token };
}

function authenticateUser({ username, password }) {
  const s = getState();
  const lower = String(username || "").trim().toLowerCase();
  if (!lower || !password) {
    return { error: "Bitte Benutzername und Passwort eingeben." };
  }

  const user = s.users.find((u) => u.usernameLower === lower);
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    return { error: "Benutzername oder Passwort falsch." };
  }

  if (user.status === "pending") {
    return { error: "Dein Konto wartet noch auf Freigabe durch einen Admin." };
  }
  if (user.status === "disabled") {
    return { error: "Dieses Konto wurde gesperrt." };
  }

  const token = createSession(user.id);
  return { user: sanitizeUser(user), token };
}

function updateOwnProfile(
  userId,
  { username, color, newPassword, avatarUrl, jobTitle, dailyQuote, bio, presence, customStatus }
) {
  const s = getState();
  const user = getUserById(userId);
  if (!user) return { error: "Benutzer nicht gefunden." };

  if (username !== undefined) {
    const clean = String(username || "").trim().slice(0, 32);
    if (clean.length < 2) {
      return { error: "Benutzername muss mindestens 2 Zeichen lang sein." };
    }
    const lower = clean.toLowerCase();
    if (s.users.some((u) => u.id !== userId && u.usernameLower === lower)) {
      return { error: "Dieser Benutzername ist bereits vergeben." };
    }
    user.username = clean;
    user.usernameLower = lower;
  }

  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) {
    user.color = color;
  }

  if (avatarUrl !== undefined) {
    const nextAvatar =
      avatarUrl && typeof avatarUrl === "string" && avatarUrl.startsWith("/api/uploads/")
        ? avatarUrl.slice(0, 200)
        : null;
    if (user.avatarUrl && user.avatarUrl !== nextAvatar) {
      removeUploadedFileByUrl(user.avatarUrl);
    }
    user.avatarUrl = nextAvatar;
  }

  if (jobTitle !== undefined) {
    user.jobTitle = String(jobTitle || "").trim().slice(0, 60);
  }
  if (dailyQuote !== undefined) {
    user.dailyQuote = String(dailyQuote || "").trim().slice(0, 140);
  }
  if (bio !== undefined) {
    user.bio = String(bio || "").trim().slice(0, 240);
  }
  if (presence !== undefined && VALID_PRESENCES.includes(presence)) {
    user.presence = presence;
  }
  if (customStatus !== undefined) {
    user.customStatus = String(customStatus || "").trim().slice(0, 80);
  }

  if (newPassword && String(newPassword).length > 0) {
    if (String(newPassword).length < 4) {
      return { error: "Neues Passwort muss mindestens 4 Zeichen lang sein." };
    }
    const { salt, hash } = hashPassword(newPassword);
    user.salt = salt;
    user.passwordHash = hash;
  }

  saveStore();
  return { user: sanitizeUser(user) };
}

function updateUserPresence(userId, { presence, customStatus }) {
  const user = getUserById(userId);
  if (!user) return { error: "Benutzer nicht gefunden." };

  if (presence !== undefined && VALID_PRESENCES.includes(presence)) {
    user.presence = presence;
  }
  if (customStatus !== undefined) {
    user.customStatus = String(customStatus || "").trim().slice(0, 80);
  }
  saveStore();
  return { user: sanitizeUser(user) };
}

// --- Admin / Master-Admin Management ---

function adminCreateUser(actor, { username, password, color, roleIds }) {
  const s = getState();
  if (!isUserAdmin(actor)) return { error: "Keine Berechtigung." };
  const v = validateCredentials(username, password);
  if (v.error) return v;

  const lower = v.cleanName.toLowerCase();
  if (s.users.some((u) => u.usernameLower === lower)) {
    return { error: "Dieser Benutzername ist bereits vergeben." };
  }

  const validRoleIds = new Set(
    s.roles
      .filter((r) => !r.isMaster && (actor.isMasterAdmin || !r.isAdmin))
      .map((r) => r.id)
  );
  const assigned = Array.from(
    new Set([
      "mitglied",
      ...(Array.isArray(roleIds) ? roleIds.filter((r) => validRoleIds.has(r)) : []),
    ])
  );

  const { salt, hash } = hashPassword(v.password);
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#5865f2";

  const user = {
    id: `u_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    username: v.cleanName,
    usernameLower: lower,
    passwordHash: hash,
    salt,
    color: safeColor,
    avatarUrl: null,
    jobTitle: "",
    dailyQuote: "",
    bio: "",
    presence: "online",
    customStatus: "",
    roleIds: assigned,
    isMasterAdmin: false,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  s.users.push(user);
  saveStore();
  return { user: sanitizeUser(user) };
}

function adminUpdateUserRoles(actor, targetUserId, roleIds) {
  const s = getState();
  const target = getUserById(targetUserId);
  if (!target) return { error: "Benutzer nicht gefunden." };
  if (!canModerate(actor, target)) {
    return { error: "Du darfst die Rollen dieses Benutzers nicht ändern." };
  }

  const validRoleIds = new Set(s.roles.map((r) => r.id));
  const nextRoles = new Set(
    (Array.isArray(roleIds) ? roleIds : []).filter((id) => validRoleIds.has(id))
  );
  nextRoles.add("mitglied");
  nextRoles.delete("master-admin");

  // Only Master-Admin may assign or revoke the Admin role
  if (!actor.isMasterAdmin) {
    if ((target.roleIds || []).includes("admin")) {
      nextRoles.add("admin");
    } else {
      nextRoles.delete("admin");
    }
  }

  target.roleIds = Array.from(nextRoles);
  saveStore();
  return { user: sanitizeUser(target) };
}

function adminSetUserStatus(actor, targetUserId, status) {
  const target = getUserById(targetUserId);
  if (!target) return { error: "Benutzer nicht gefunden." };
  if (!canModerate(actor, target)) {
    return { error: "Du hast keine Berechtigung, diesen Benutzer zu sperren oder freizugeben." };
  }
  if (!["active", "pending", "disabled"].includes(status)) {
    return { error: "Ungültiger Status." };
  }
  target.status = status;
  if (status !== "active") {
    revokeAllUserSessions(target.id);
  }
  saveStore();
  return { user: sanitizeUser(target) };
}

function adminResetPassword(actor, targetUserId, newPassword) {
  const target = getUserById(targetUserId);
  if (!target) return { error: "Benutzer nicht gefunden." };
  if (!canModerate(actor, target)) {
    return { error: "Keine Berechtigung für diesen Benutzer." };
  }
  if (!newPassword || String(newPassword).length < 4) {
    return { error: "Passwort muss mindestens 4 Zeichen lang sein." };
  }
  const { salt, hash } = hashPassword(newPassword);
  target.salt = salt;
  target.passwordHash = hash;
  saveStore();
  return { ok: true };
}

function adminDeleteUser(actor, targetUserId) {
  const s = getState();
  const idx = s.users.findIndex((u) => u.id === targetUserId);
  if (idx === -1) return { error: "Benutzer nicht gefunden." };
  const target = s.users[idx];
  if (!canModerate(actor, target)) {
    return { error: "Du darfst diesen Benutzer nicht löschen." };
  }
  if (target.avatarUrl) removeUploadedFileByUrl(target.avatarUrl);
  s.users.splice(idx, 1);
  for (const ch of s.channels) {
    if (Array.isArray(ch.allowedUserIds)) {
      ch.allowedUserIds = ch.allowedUserIds.filter((id) => id !== targetUserId);
    }
  }
  revokeAllUserSessions(targetUserId);
  saveStore();
  return { deletedUserId: targetUserId };
}

function createRole({ name, color }) {
  const s = getState();
  const cleanName = String(name || "").trim().slice(0, 28);
  if (cleanName.length < 2) {
    return { error: "Rollenname muss mindestens 2 Zeichen lang sein." };
  }
  let id = sanitizeSlug(cleanName);
  if (s.roles.some((r) => r.id === id)) {
    let i = 2;
    while (s.roles.some((r) => r.id === `${id}-${i}`)) i++;
    id = `${id}-${i}`;
  }
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#0ea5e9";
  const role = { id, name: cleanName, color: safeColor, isSystem: false };
  s.roles.push(role);
  saveStore();
  return { role };
}

function deleteRole(roleId) {
  const s = getState();
  const idx = s.roles.findIndex((r) => r.id === roleId);
  if (idx === -1) return { error: "Rolle nicht gefunden." };
  if (s.roles[idx].isSystem) {
    return { error: "System-Rollen können nicht gelöscht werden." };
  }
  s.roles.splice(idx, 1);
  for (const u of s.users) {
    u.roleIds = (u.roleIds || []).filter((id) => id !== roleId);
  }
  for (const ch of s.channels) {
    ch.allowedRoleIds = (ch.allowedRoleIds || []).filter((id) => id !== roleId);
  }
  saveStore();
  return { deletedRoleId: roleId };
}

function updateSettings(partial) {
  const s = getState();
  if (typeof partial.allowRegistration === "boolean") {
    s.settings.allowRegistration = partial.allowRegistration;
  }
  if (typeof partial.requireApproval === "boolean") {
    s.settings.requireApproval = partial.requireApproval;
  }
  if (typeof partial.allowMembersCreatePublicChannels === "boolean") {
    s.settings.allowMembersCreatePublicChannels = partial.allowMembersCreatePublicChannels;
  }
  saveStore();
  return { settings: s.settings };
}

// --- Custom Emojis ---

function sanitizeShortcode(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 24);
}

function addCustomEmoji({ name, url, filename, user }) {
  const s = getState();
  if (!url || !filename) {
    return { error: "Ungültige Bilddatei." };
  }
  let code = sanitizeShortcode(name);
  if (code.length < 2) {
    return { error: "Emoji-Name muss mindestens 2 Buchstaben/Zahlen haben." };
  }
  if (s.customEmojis.some((e) => e.shortcode === code)) {
    let i = 2;
    while (s.customEmojis.some((e) => e.shortcode === `${code}_${i}`)) i++;
    code = `${code}_${i}`;
  }

  const emoji = {
    id: `em_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
    name: String(name || code).trim().slice(0, 28),
    shortcode: code,
    url,
    filename: path.basename(filename),
    uploadedBy: user.username,
    uploadedByUserId: user.id,
    createdAt: new Date().toISOString(),
  };

  s.customEmojis.push(emoji);
  saveStore();
  return { emoji };
}

function deleteCustomEmoji({ emojiId, user }) {
  const s = getState();
  const idx = s.customEmojis.findIndex((e) => e.id === emojiId);
  if (idx === -1) return { error: "Emoji nicht gefunden." };
  const target = s.customEmojis[idx];
  if (target.uploadedByUserId !== user.id && !isUserAdmin(user)) {
    return { error: "Du kannst nur deine eigenen Emojis löschen." };
  }
  removeUploadedFileByUrl(target.url);
  s.customEmojis.splice(idx, 1);
  saveStore();
  return { deletedEmojiId: emojiId };
}

// --- Permissions & Channel Access ---

function canAccessChannel(user, channel) {
  if (!user || user.status !== "active" || !channel) return false;
  if (isUserAdmin(user)) return true;
  if (!channel.isPrivate) return true;

  const userRoles = Array.isArray(user.roleIds) ? user.roleIds : [];
  const allowedRoles = Array.isArray(channel.allowedRoleIds) ? channel.allowedRoleIds : [];
  const allowedUsers = Array.isArray(channel.allowedUserIds) ? channel.allowedUserIds : [];

  if (allowedUsers.includes(user.id)) return true;
  for (const r of userRoles) {
    if (allowedRoles.includes(r)) return true;
  }
  return false;
}

function getChannelById(channelId) {
  const s = getState();
  return s.channels.find((c) => c.id === channelId) || null;
}

function getAccessibleChannelsForUser(user) {
  const s = getState();
  return s.channels.filter((ch) => canAccessChannel(user, ch));
}

function getClientInitStateForUser(user) {
  const s = getState();
  const visibleChannels = getAccessibleChannelsForUser(user);
  const trimmedMessages = {};
  for (const ch of visibleChannels) {
    if (ch.type === "text") {
      const list = s.messages[ch.id] || [];
      trimmedMessages[ch.id] = list.slice(-250);
    }
  }

  const adminAccess = isUserAdmin(user);
  const publicUsers = s.users
    .filter((u) => u.status === "active")
    .map(sanitizeUser);

  return {
    serverName: s.serverName || "HR inter ComLab",
    currentUser: sanitizeUser(user),
    roles: s.roles,
    settings: s.settings,
    customEmojis: s.customEmojis || [],
    channels: visibleChannels,
    messages: trimmedMessages,
    publicUsers,
    allUsers: adminAccess ? s.users.map(sanitizeUser) : [],
  };
}

// --- Channels & Messages ---

function sanitizeSlug(name) {
  const slug = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9_ -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return slug || "item-" + crypto.randomBytes(2).toString("hex");
}

function sanitizeChannelColor(color) {
  if (!color || typeof color !== "string") return null;
  const trimmed = color.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : null;
}

function createChannel({
  name,
  type,
  topic,
  color,
  isPrivate,
  allowedRoleIds,
  allowedUserIds,
  createdBy,
  actorUser,
}) {
  const s = getState();
  const chType = type === "voice" ? "voice" : "text";

  const cleanDisplay =
    chType === "voice"
      ? String(name || "").trim().replace(/\s+/g, " ").slice(0, 32)
      : String(name || "")
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9äöüß\-_]/gi, "")
          .slice(0, 32);

  if (!cleanDisplay) {
    return { error: "Bitte einen gültigen Channel-Namen eingeben." };
  }

  const adminActor = isUserAdmin(actorUser);
  const priv = adminActor ? Boolean(isPrivate) : false;
  const validRoleIds = new Set(s.roles.map((r) => r.id));
  const validUserIds = new Set(s.users.map((u) => u.id));

  let id = (chType === "voice" ? "voice-" : "") + sanitizeSlug(cleanDisplay);
  if (s.channels.some((c) => c.id === id)) {
    let i = 2;
    while (s.channels.some((c) => c.id === `${id}-${i}`)) i++;
    id = `${id}-${i}`;
  }

  const channel = {
    id,
    name: cleanDisplay,
    type: chType,
    topic: String(topic || "").trim().slice(0, 140),
    color: sanitizeChannelColor(color),
    isPrivate: priv,
    allowedRoleIds: priv
      ? Array.from(
          new Set(
            (Array.isArray(allowedRoleIds) ? allowedRoleIds : []).filter((r) =>
              validRoleIds.has(r)
            )
          )
        )
      : [],
    allowedUserIds: priv
      ? Array.from(
          new Set(
            (Array.isArray(allowedUserIds) ? allowedUserIds : []).filter((u) =>
              validUserIds.has(u)
            )
          )
        )
      : [],
    createdAt: new Date().toISOString(),
    createdBy: createdBy || "Unbekannt",
  };

  s.channels.push(channel);
  if (chType === "text") {
    s.messages[id] = [];
  }
  saveStore();
  return { channel };
}

function updateChannel({ channelId, name, topic, color, isPrivate, allowedRoleIds, allowedUserIds }) {
  const s = getState();
  const ch = getChannelById(channelId);
  if (!ch) return { error: "Channel nicht gefunden." };

  if (name !== undefined && channelId !== "allgemein") {
    const clean =
      ch.type === "voice"
        ? String(name || "").trim().replace(/\s+/g, " ").slice(0, 32)
        : String(name || "")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^a-z0-9äöüß\-_]/gi, "")
            .slice(0, 32);
    if (clean) ch.name = clean;
  }

  if (topic !== undefined) {
    ch.topic = String(topic || "").trim().slice(0, 140);
  }

  if (color !== undefined) {
    ch.color = sanitizeChannelColor(color);
  }

  if (channelId === "allgemein") {
    ch.isPrivate = false;
    ch.allowedRoleIds = [];
    ch.allowedUserIds = [];
  } else if (typeof isPrivate === "boolean") {
    const validRoleIds = new Set(s.roles.map((r) => r.id));
    const validUserIds = new Set(s.users.map((u) => u.id));
    ch.isPrivate = isPrivate;
    ch.allowedRoleIds = isPrivate
      ? Array.from(
          new Set(
            (Array.isArray(allowedRoleIds) ? allowedRoleIds : []).filter((r) =>
              validRoleIds.has(r)
            )
          )
        )
      : [];
    ch.allowedUserIds = isPrivate
      ? Array.from(
          new Set(
            (Array.isArray(allowedUserIds) ? allowedUserIds : []).filter((u) =>
              validUserIds.has(u)
            )
          )
        )
      : [];
  }

  saveStore();
  return { channel: ch };
}

function deleteChannel(channelId) {
  const s = getState();
  if (channelId === "allgemein") {
    return { error: "Der Standard-Channel #allgemein kann nicht gelöscht werden." };
  }
  const idx = s.channels.findIndex((c) => c.id === channelId);
  if (idx === -1) return { error: "Channel nicht gefunden." };

  s.channels.splice(idx, 1);
  delete s.messages[channelId];
  saveStore();
  return { deletedId: channelId };
}

function sanitizeAttachments(attachments, legacyImage) {
  const list = [];
  if (Array.isArray(attachments)) {
    for (const item of attachments.slice(0, 12)) {
      if (!item || typeof item !== "object" || !item.url || !item.filename) continue;
      const safeFilename = path.basename(String(item.filename));
      list.push({
        url: `/api/uploads/${safeFilename}`,
        filename: safeFilename,
        originalName: String(item.originalName || safeFilename).slice(0, 180),
        size: Number(item.size) || 0,
        mimeType: String(item.mimeType || "application/octet-stream").slice(0, 120),
        category: String(item.category || "file").slice(0, 24),
      });
    }
  } else if (legacyImage && legacyImage.url && legacyImage.filename) {
    const safeFilename = path.basename(String(legacyImage.filename));
    list.push({
      url: `/api/uploads/${safeFilename}`,
      filename: safeFilename,
      originalName: String(legacyImage.originalName || safeFilename).slice(0, 180),
      size: Number(legacyImage.size) || 0,
      mimeType: String(legacyImage.mimeType || "image/png").slice(0, 120),
      category: "image",
    });
  }
  return list;
}

function addMessage({ channelId, user, text, image, attachments, replyTo }) {
  const s = getState();
  const channel = getChannelById(channelId);
  if (!channel || channel.type !== "text") {
    return { error: "Text-Channel existiert nicht." };
  }
  if (!canAccessChannel(user, channel)) {
    return { error: "Keine Berechtigung für diesen Channel." };
  }

  if (!s.messages[channelId]) s.messages[channelId] = [];

  const cleanText = String(text || "").trim().slice(0, 20000);
  const cleanAttachments = sanitizeAttachments(attachments, image);
  if (!cleanText && cleanAttachments.length === 0) {
    return { error: "Nachricht darf nicht leer sein." };
  }

  const firstImg =
    cleanAttachments.length === 1 && cleanAttachments[0].category === "image"
      ? cleanAttachments[0]
      : null;

  const msg = {
    id: `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
    channelId,
    userId: user.id,
    username: user.username,
    color: user.color || "#5865f2",
    avatarUrl: user.avatarUrl || null,
    isMasterAdmin: Boolean(user.isMasterAdmin),
    isAdmin: isUserAdmin(user),
    text: cleanText,
    image: firstImg,
    attachments: cleanAttachments,
    replyTo: replyTo || null,
    reactions: {},
    createdAt: new Date().toISOString(),
  };

  s.messages[channelId].push(msg);
  if (s.messages[channelId].length > MAX_MESSAGES_PER_CHANNEL) {
    s.messages[channelId] = s.messages[channelId].slice(-MAX_MESSAGES_PER_CHANNEL);
  }
  saveStore();
  return { message: msg };
}

function deleteMessage({ channelId, messageId, user }) {
  const s = getState();
  const channel = getChannelById(channelId);
  if (!channel || !canAccessChannel(user, channel)) {
    return { error: "Keine Berechtigung." };
  }

  const list = s.messages[channelId];
  if (!list) return { error: "Channel nicht gefunden." };

  const idx = list.findIndex((m) => m.id === messageId);
  if (idx === -1) return { error: "Nachricht nicht gefunden." };

  const msg = list[idx];
  const isOwn = msg.userId === user.id;
  const author = getUserById(msg.userId);
  const adminCanDel =
    user.isMasterAdmin || (isUserAdmin(user) && !(author && author.isMasterAdmin));

  if (!isOwn && !adminCanDel) {
    return { error: "Du kannst nur deine eigenen Nachrichten löschen." };
  }

  const filesToDelete = new Set();
  if (msg.image && msg.image.filename) {
    filesToDelete.add(path.basename(msg.image.filename));
  }
  if (Array.isArray(msg.attachments)) {
    for (const att of msg.attachments) {
      if (att && att.filename) filesToDelete.add(path.basename(att.filename));
    }
  }
  for (const safeName of filesToDelete) {
    const fullPath = path.join(UPLOADS_DIR, safeName);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch (_) {}
    }
  }

  list.splice(idx, 1);
  saveStore();
  return { deletedMessageId: messageId, channelId };
}

function toggleReaction({ channelId, messageId, emoji, user }) {
  const s = getState();
  const channel = getChannelById(channelId);
  if (!channel || !canAccessChannel(user, channel)) {
    return { error: "Keine Berechtigung." };
  }
  const list = s.messages[channelId];
  if (!list) return { error: "Channel nicht gefunden." };

  const msg = list.find((m) => m.id === messageId);
  if (!msg) return { error: "Nachricht nicht gefunden." };

  const cleanEmoji = String(emoji || "").trim().slice(0, 48);
  if (!cleanEmoji) return { error: "Ungültiges Emoji." };

  if (!msg.reactions) msg.reactions = {};
  if (!Array.isArray(msg.reactions[cleanEmoji])) {
    msg.reactions[cleanEmoji] = [];
  }

  const existingIdx = msg.reactions[cleanEmoji].findIndex((u) => u.userId === user.id);
  if (existingIdx >= 0) {
    msg.reactions[cleanEmoji].splice(existingIdx, 1);
    if (msg.reactions[cleanEmoji].length === 0) {
      delete msg.reactions[cleanEmoji];
    }
  } else {
    msg.reactions[cleanEmoji].push({ userId: user.id, username: user.username });
  }

  saveStore();
  return { message: msg };
}

module.exports = {
  DATA_DIR,
  UPLOADS_DIR,
  loadStore,
  getState,
  needsSetup,
  isUserAdmin,
  canModerate,
  sanitizeUser,
  getUserById,
  getUserBySessionToken,
  deleteSession,
  revokeAllUserSessions,
  setupMasterAdmin,
  registerUser,
  authenticateUser,
  updateOwnProfile,
  updateUserPresence,
  adminCreateUser,
  adminUpdateUserRoles,
  adminSetUserStatus,
  adminResetPassword,
  adminDeleteUser,
  createRole,
  deleteRole,
  updateSettings,
  addCustomEmoji,
  deleteCustomEmoji,
  canAccessChannel,
  getChannelById,
  getAccessibleChannelsForUser,
  getClientInitStateForUser,
  createChannel,
  updateChannel,
  deleteChannel,
  addMessage,
  deleteMessage,
  toggleReaction,
};
