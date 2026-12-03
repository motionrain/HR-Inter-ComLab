const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = path.join(__dirname, "..", "data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const STORE_FILE = path.join(DATA_DIR, "store.json");

const MAX_MESSAGES_PER_CHANNEL = 1000;
const WELCOME_TEXT = "Willkommen bei Hans Richters - HR inter ComLab! Alle Nachrichten und Bilder bleiben zu 100 % lokal auf diesem Gerät. Klicke oben rechts auf „Teilen / QR“, um weitere Geräte im WLAN einzuladen.";

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function getDefaultData() {
  const now = new Date().toISOString();
  return {
    serverName: "HR inter ComLab",
    channels: [
      {
        id: "allgemein",
        name: "allgemein",
        topic: "Hauptchat für alle im lokalen Netzwerk",
        createdAt: now,
        createdBy: "System",
      },
      {
        id: "ankuendigungen",
        name: "ankündigungen",
        topic: "Wichtige Infos, Termine & Updates",
        createdAt: now,
        createdBy: "System",
      },
      {
        id: "bilder-und-medien",
        name: "bilder-und-medien",
        topic: "Fotos, Screenshots und lustige Bilder teilen",
        createdAt: now,
        createdBy: "System",
      },
      {
        id: "off-topic",
        name: "off-topic",
        topic: "Alles andere und lockerer Plausch",
        createdAt: now,
        createdBy: "System",
      },
    ],
    messages: {
      allgemein: [
        {
          id: "welcome-1",
          channelId: "allgemein",
          userId: "system",
          username: "HR inter ComLab",
          color: "#5865f2",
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

function loadStore() {
  ensureDirs();
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.channels) && parsed.messages) {
        state = parsed;
        const allgemein = state.messages && Array.isArray(state.messages.allgemein)
          ? state.messages.allgemein
          : null;
        if (allgemein) {
          const welcomeMsg = allgemein.find((m) => m.id === "welcome-1");
          if (welcomeMsg && welcomeMsg.text !== WELCOME_TEXT) {
            welcomeMsg.text = WELCOME_TEXT;
            saveStore();
          }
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

function getClientInitState() {
  const s = getState();
  const trimmedMessages = {};
  for (const ch of s.channels) {
    const list = s.messages[ch.id] || [];
    trimmedMessages[ch.id] = list.slice(-250);
  }
  return {
    serverName: s.serverName || "HR inter ComLab",
    channels: s.channels,
    messages: trimmedMessages,
  };
}

function sanitizeChannelId(name) {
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
  return slug || "channel-" + crypto.randomBytes(2).toString("hex");
}

function createChannel({ name, topic, createdBy }) {
  const s = getState();
  const cleanDisplay = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9äöüß\-_]/gi, "")
    .slice(0, 32);

  if (!cleanDisplay) return { error: "Bitte einen gültigen Channel-Namen eingeben." };

  let id = sanitizeChannelId(cleanDisplay);
  if (s.channels.some((c) => c.id === id)) {
    let i = 2;
    while (s.channels.some((c) => c.id === `${id}-${i}`)) i++;
    id = `${id}-${i}`;
  }

  const channel = {
    id,
    name: cleanDisplay,
    topic: String(topic || "").trim().slice(0, 140),
    createdAt: new Date().toISOString(),
    createdBy: createdBy || "Unbekannt",
  };

  s.channels.push(channel);
  s.messages[id] = [];
  saveStore();
  return { channel };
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

function addMessage({ channelId, userId, username, color, text, image, replyTo }) {
  const s = getState();
  if (!s.messages[channelId]) {
    const exists = s.channels.some((c) => c.id === channelId);
    if (!exists) return { error: "Channel existiert nicht." };
    s.messages[channelId] = [];
  }

  const cleanText = String(text || "").trim().slice(0, 4000);
  if (!cleanText && !image) {
    return { error: "Nachricht darf nicht leer sein." };
  }

  const msg = {
    id: `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
    channelId,
    userId,
    username: String(username || "Gast").slice(0, 32),
    color: color || "#5865f2",
    text: cleanText,
    image: image || null,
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

function deleteMessage({ channelId, messageId, userId }) {
  const s = getState();
  const list = s.messages[channelId];
  if (!list) return { error: "Channel nicht gefunden." };

  const idx = list.findIndex((m) => m.id === messageId);
  if (idx === -1) return { error: "Nachricht nicht gefunden." };

  const msg = list[idx];
  if (msg.userId !== userId) {
    return { error: "Du kannst nur deine eigenen Nachrichten löschen." };
  }

  // Optional: remove uploaded image file if not referenced elsewhere
  if (msg.image && msg.image.filename) {
    const safeName = path.basename(msg.image.filename);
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

function toggleReaction({ channelId, messageId, emoji, userId, username }) {
  const s = getState();
  const list = s.messages[channelId];
  if (!list) return { error: "Channel nicht gefunden." };

  const msg = list.find((m) => m.id === messageId);
  if (!msg) return { error: "Nachricht nicht gefunden." };

  const cleanEmoji = String(emoji || "").trim().slice(0, 16);
  if (!cleanEmoji) return { error: "Ungültiges Emoji." };

  if (!msg.reactions) msg.reactions = {};
  if (!Array.isArray(msg.reactions[cleanEmoji])) {
    msg.reactions[cleanEmoji] = [];
  }

  const existingIdx = msg.reactions[cleanEmoji].findIndex((u) => u.userId === userId);
  if (existingIdx >= 0) {
    msg.reactions[cleanEmoji].splice(existingIdx, 1);
    if (msg.reactions[cleanEmoji].length === 0) {
      delete msg.reactions[cleanEmoji];
    }
  } else {
    msg.reactions[cleanEmoji].push({ userId, username });
  }

  saveStore();
  return { message: msg };
}

module.exports = {
  DATA_DIR,
  UPLOADS_DIR,
  loadStore,
  getClientInitState,
  createChannel,
  deleteChannel,
  addMessage,
  deleteMessage,
  toggleReaction,
};
