"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import {
  Hash,
  Lock,
  Menu,
  QrCode,
  Search,
  X,
  SmilePlus,
  CornerUpLeft,
  Trash2,
  Download,
  Upload,
  Crown,
  Shield,
  SlidersHorizontal,
  Film,
  Music,
  FileText,
  FileArchive,
  FileCode2,
  File,
  ExternalLink,
} from "lucide-react";
import EmojiPicker from "./EmojiPicker";
import MessageInput from "./MessageInput";
import Avatar from "./Avatar";
import CodeBlock from "./CodeBlock";
import LinkPreviewCard from "./LinkPreviewCard";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥"];

function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  } catch (_) {
    return "";
  }
}

function formatDayLabel(iso) {
  try {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return "Heute";
    if (d.toDateString() === yesterday.toDateString()) return "Gestern";
    return d.toLocaleDateString("de-DE", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  } catch (_) {
    return "";
  }
}

function formatFileSize(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getDownloadUrl(att) {
  const sep = att.url.includes("?") ? "&" : "?";
  return `${att.url}${sep}download=1&name=${encodeURIComponent(att.originalName || att.filename || "datei")}`;
}

function parseMessageBlocks(text) {
  if (!text) return [];
  const blocks = [];
  const fenceRx = /```([a-zA-Z0-9_+-]*)[ \t]*\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = fenceRx.exec(text)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: "text", content: text.slice(lastIndex, match.index) });
    }
    blocks.push({
      type: "code",
      language: (match[1] || "").trim(),
      content: match[2].replace(/\n$/, ""),
    });
    lastIndex = fenceRx.lastIndex;
  }

  if (lastIndex < text.length) {
    blocks.push({ type: "text", content: text.slice(lastIndex) });
  }
  return blocks;
}

function extractUrlsOutsideCode(text) {
  if (!text) return [];
  const blocks = parseMessageBlocks(text);
  const urls = [];
  const seen = new Set();
  const urlRx = /https?:\/\/[^\s<>"'`]+/g;

  for (const b of blocks) {
    if (b.type !== "text") continue;
    // Strip inline code `...` before scanning for links
    const withoutInline = b.content.replace(/`[^`\n]+`/g, "");
    let m;
    while ((m = urlRx.exec(withoutInline)) !== null) {
      const cleaned = m[0].replace(/[.,;:!?)\]]+$/, "");
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        urls.push(cleaned);
        if (urls.length >= 3) return urls;
      }
    }
  }
  return urls;
}

function renderInlineText(text, emojiByCode) {
  if (!text) return null;

  const stripped = text.trim();
  const onlyCustomTokens = stripped.split(/\s+/).filter(Boolean);
  const isJumboCustom =
    onlyCustomTokens.length > 0 &&
    onlyCustomTokens.length <= 6 &&
    onlyCustomTokens.every((tok) => {
      const m = tok.match(/^:([a-z0-9_]+):$/i);
      return Boolean(m && emojiByCode[m[1].toLowerCase()]);
    });

  if (isJumboCustom) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 py-0.5">
        {onlyCustomTokens.map((tok, i) => {
          const code = tok.slice(1, -1).toLowerCase();
          const ce = emojiByCode[code];
          return (
            <img
              key={i}
              src={ce.url}
              alt={`:${ce.shortcode}:`}
              title={`:${ce.shortcode}:`}
              className="w-11 h-11 object-contain inline-block"
            />
          );
        })}
      </span>
    );
  }

  // Inline code (`...`), URLs, or custom emoji (:code:)
  const tokenRegex = /(`[^`\n]+`|https?:\/\/[^\s<>"'`]+|:[a-zA-Z0-9_]{2,24}:)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-discord-darkest border border-discord-divider/70 font-mono text-[13px] text-amber-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^https?:\/\//.test(part)) {
      const cleaned = part.replace(/[.,;:!?)\]]+$/, "");
      const trailing = part.slice(cleaned.length);
      return (
        <span key={idx}>
          <a
            href={cleaned}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 hover:underline break-all"
          >
            {cleaned}
          </a>
          {trailing}
        </span>
      );
    }
    if (/^:[a-zA-Z0-9_]{2,24}:$/.test(part)) {
      const code = part.slice(1, -1).toLowerCase();
      const ce = emojiByCode[code];
      if (ce) {
        return (
          <img
            key={idx}
            src={ce.url}
            alt={part}
            title={`:${ce.shortcode}:`}
            className="w-6 h-6 object-contain inline-block align-text-bottom mx-0.5"
          />
        );
      }
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderRichMessage(text, emojiByCode) {
  const blocks = parseMessageBlocks(text);
  return blocks.map((block, idx) => {
    if (block.type === "code") {
      return <CodeBlock key={idx} code={block.content} language={block.language} />;
    }
    const content = block.content.replace(/^\n+|\n+$/g, "");
    if (!content) return null;
    return (
      <p
        key={idx}
        className="text-sm sm:text-[15px] text-discord-text whitespace-pre-wrap break-words leading-relaxed"
      >
        {renderInlineText(content, emojiByCode)}
      </p>
    );
  });
}

function AttachmentIcon({ category }) {
  switch (category) {
    case "pdf":
      return <FileText className="w-6 h-6 text-red-400 shrink-0" />;
    case "archive":
      return <FileArchive className="w-6 h-6 text-amber-400 shrink-0" />;
    case "code":
      return <FileCode2 className="w-6 h-6 text-indigo-400 shrink-0" />;
    default:
      return <File className="w-6 h-6 text-sky-400 shrink-0" />;
  }
}

function AttachmentItem({ att, onOpenLightbox }) {
  const cat = att.category || (att.mimeType?.startsWith("image/") ? "image" : "file");
  const dlUrl = getDownloadUrl(att);

  // 1. Image Attachment
  if (cat === "image") {
    return (
      <div className="mt-2">
        <img
          src={att.url}
          alt={att.originalName || "Hochgeladenes Bild"}
          onClick={() => onOpenLightbox(att)}
          className="max-w-full sm:max-w-md max-h-80 rounded-xl border border-discord-divider/60 cursor-zoom-in hover:brightness-105 transition shadow-md object-contain bg-discord-darkest/50"
          loading="lazy"
        />
      </div>
    );
  }

  // 2. Video Attachment — Direct Inline Player with Range Streaming!
  if (cat === "video") {
    return (
      <div className="mt-2 max-w-xl rounded-xl overflow-hidden bg-discord-darkest border border-discord-divider shadow-md">
        <video
          src={att.url}
          controls
          preload="metadata"
          playsInline
          className="w-full max-h-96 bg-black block"
        />
        <div className="px-3 py-2 bg-discord-darker/90 border-t border-discord-divider/70 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-white font-medium truncate">{att.originalName}</span>
            {att.size > 0 && (
              <span className="text-discord-muted shrink-0">· {formatFileSize(att.size)}</span>
            )}
          </div>
          <a
            href={dlUrl}
            download={att.originalName}
            className="px-2.5 py-1 rounded-md bg-discord-active hover:bg-discord-blurple text-white font-medium flex items-center gap-1 transition shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Speichern</span>
          </a>
        </div>
      </div>
    );
  }

  // 3. Audio Attachment — Direct Inline Player!
  if (cat === "audio") {
    return (
      <div className="mt-2 max-w-md rounded-xl p-3 bg-discord-darker border border-discord-divider shadow-sm space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Music className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-white font-medium truncate">{att.originalName}</span>
            {att.size > 0 && (
              <span className="text-discord-muted shrink-0">({formatFileSize(att.size)})</span>
            )}
          </div>
          <a
            href={dlUrl}
            download={att.originalName}
            title="Audiodatei herunterladen"
            className="p-1.5 rounded-md bg-discord-darkest hover:bg-discord-blurple text-discord-text hover:text-white transition shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
          </a>
        </div>
        <audio src={att.url} controls preload="metadata" className="w-full h-9" />
      </div>
    );
  }

  // 4. Generic / PDF / Archive / Code File Card
  return (
    <div className="mt-2 max-w-md rounded-xl px-3.5 py-3 bg-discord-darker border border-discord-divider hover:border-discord-blurple/60 transition flex items-center justify-between gap-3 shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-discord-darkest flex items-center justify-center shrink-0">
          <AttachmentIcon category={cat} />
        </div>
        <div className="min-w-0">
          <a
            href={dlUrl}
            download={att.originalName}
            className="block text-sm font-semibold text-sky-400 hover:underline truncate"
            title={att.originalName}
          >
            {att.originalName}
          </a>
          <div className="text-[11px] text-discord-muted">
            {formatFileSize(att.size)}
            {att.mimeType && att.mimeType !== "application/octet-stream"
              ? ` · ${att.mimeType.split(";")[0]}`
              : ""}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {cat === "pdf" && (
          <a
            href={att.url}
            target="_blank"
            rel="noopener noreferrer"
            title="PDF im Browser öffnen"
            className="p-2 rounded-lg bg-discord-darkest hover:bg-discord-active text-discord-text hover:text-white transition"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
        <a
          href={dlUrl}
          download={att.originalName}
          title="Datei herunterladen"
          className="p-2 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover text-white transition"
        >
          <Download className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}

export default function ChatArea({
  channel,
  messages,
  currentUser,
  userMap = {},
  customEmojis = [],
  typingUsers,
  onOpenMobileMenu,
  onOpenShare,
  onOpenEditChannel,
  onOpenUserProfile,
  onSendMessage,
  onDeleteMessage,
  onToggleReaction,
  onCreateCustomEmoji,
  onDeleteCustomEmoji,
  onTypingChange,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState([]);

  const bottomRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const prevChannelIdRef = useRef(null);

  const emojiByCode = useMemo(() => {
    const map = {};
    for (const ce of customEmojis) {
      map[ce.shortcode.toLowerCase()] = ce;
    }
    return map;
  }, [customEmojis]);

  const emojiById = useMemo(() => {
    const map = {};
    for (const ce of customEmojis) {
      map[ce.id] = ce;
    }
    return map;
  }, [customEmojis]);

  const filteredMessages = searchQuery.trim()
    ? messages.filter((m) => {
        const q = searchQuery.toLowerCase();
        const attMatch = (m.attachments || []).some((a) =>
          (a.originalName || "").toLowerCase().includes(q)
        );
        return (
          (m.text || "").toLowerCase().includes(q) ||
          (m.username || "").toLowerCase().includes(q) ||
          attMatch
        );
      })
    : messages;

  useEffect(() => {
    const switched = prevChannelIdRef.current !== channel?.id;
    prevChannelIdRef.current = channel?.id;

    if (switched) {
      setReplyTo(null);
      setSearchQuery("");
      setSearchOpen(false);
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
      return;
    }

    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 220) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, channel?.id]);

  useEffect(() => {
    function closePicker() {
      setReactionPickerMsgId(null);
    }
    if (reactionPickerMsgId) {
      window.addEventListener("click", closePicker);
      return () => window.removeEventListener("click", closePicker);
    }
  }, [reactionPickerMsgId]);

  function handleDragOver(e) {
    e.preventDefault();
    if (e.dataTransfer?.types?.includes("Files")) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(e) {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      setDroppedFiles(files);
    }
  }

  if (!channel) {
    return (
      <div className="flex-1 flex items-center justify-center text-discord-muted">
        Wähle links einen Text-Channel aus.
      </div>
    );
  }

  return (
    <main
      className="flex-1 flex flex-col h-full min-w-0 bg-discord-dark relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag & Drop Overlay for ALL file types */}
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-discord-blurple/25 backdrop-blur-sm border-4 border-dashed border-discord-blurple m-3 rounded-2xl flex flex-col items-center justify-center pointer-events-none">
          <div className="bg-discord-darkest px-6 py-4 rounded-2xl shadow-2xl flex flex-col items-center gap-2">
            <Upload className="w-10 h-10 text-discord-blurple" />
            <div className="text-white font-bold text-lg">
              Dateien in #{channel.name} hochladen
            </div>
            <div className="text-xs text-discord-muted">
              Alle Dateiformate erlaubt — Videos, Bilder, ZIPs, PDFs, Dokumente (ohne Größenlimit)
            </div>
          </div>
        </div>
      )}

      {/* Top Channel Bar */}
      <header className="h-14 px-3 sm:px-4 border-b border-discord-darkest flex items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-1.5 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover"
            title="Menü öffnen"
          >
            <Menu className="w-5 h-5" />
          </button>

          {channel.isPrivate ? (
            <Lock
              className="w-4 h-4 shrink-0"
              style={{ color: channel.color || "#fbbf24" }}
            />
          ) : (
            <Hash
              className="w-5 h-5 shrink-0"
              style={{ color: channel.color || "#949ba4" }}
            />
          )}
          <h2
            className="font-bold text-white text-base truncate"
            style={channel.color ? { color: channel.color } : undefined}
          >
            {channel.name}
          </h2>

          {channel.isPrivate && (
            <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold shrink-0">
              Privat
            </span>
          )}

          {channel.topic && (
            <>
              <div className="hidden lg:block w-px h-5 bg-discord-divider mx-1" />
              <p className="hidden lg:block text-xs text-discord-muted truncate">
                {channel.topic}
              </p>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {currentUser?.isAdmin && (
            <button
              type="button"
              onClick={() => onOpenEditChannel(channel)}
              title="Channel, Prioritäts-Farbe & Rechte bearbeiten"
              className="p-2 rounded-lg text-discord-muted hover:text-amber-300 hover:bg-discord-hover transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}

          {searchOpen ? (
            <div className="flex items-center bg-discord-darkest rounded-md px-2 py-1 border border-discord-divider">
              <Search className="w-3.5 h-3.5 text-discord-muted mr-1.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Im Channel suchen..."
                autoFocus
                className="bg-transparent text-xs text-white placeholder-discord-muted outline-none w-32 sm:w-44"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                className="text-discord-muted hover:text-white ml-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Nachrichten & Dateien durchsuchen"
              className="p-2 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShare}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover text-white text-xs font-semibold transition"
          >
            <QrCode className="w-4 h-4" />
            <span className="hidden sm:inline">Teilen / QR</span>
          </button>
        </div>
      </header>

      {/* Messages Feed */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-0.5"
      >
        {!searchQuery && (
          <div className="pb-6 mb-4 border-b border-discord-divider/60">
            <div className="w-14 h-14 rounded-full bg-discord-active flex items-center justify-center mb-3">
              {channel.isPrivate ? (
                <Lock
                  className="w-7 h-7"
                  style={{ color: channel.color || "#fbbf24" }}
                />
              ) : (
                <Hash
                  className="w-8 h-8"
                  style={{ color: channel.color || "#ffffff" }}
                />
              )}
            </div>
            <h3
              className="text-2xl font-bold text-white"
              style={channel.color ? { color: channel.color } : undefined}
            >
              Willkommen in #{channel.name}!
            </h3>
            <p className="text-sm text-discord-muted mt-1">
              {channel.topic || `Dies ist der Beginn des Channels #${channel.name}.`}
            </p>
          </div>
        )}

        {filteredMessages.length === 0 && searchQuery && (
          <div className="py-12 text-center text-sm text-discord-muted">
            Keine Nachrichten für „{searchQuery}“ gefunden.
          </div>
        )}

        {filteredMessages.map((msg, index) => {
          const prev = filteredMessages[index - 1];
          const currDate = new Date(msg.createdAt);
          const prevDate = prev ? new Date(prev.createdAt) : null;

          const showDayDivider =
            !prevDate || currDate.toDateString() !== prevDate.toDateString();

          const isGrouped =
            !showDayDivider &&
            prev &&
            prev.userId === msg.userId &&
            !msg.replyTo &&
            currDate - prevDate < 5 * 60 * 1000;

          const liveAuthor = msg.userId !== "system" ? userMap[msg.userId] : null;
          const authorIsMaster = liveAuthor ? liveAuthor.isMasterAdmin : msg.isMasterAdmin;
          const authorIsAdmin = liveAuthor ? liveAuthor.isAdmin : msg.isAdmin;
          const authorAvatar = liveAuthor ? liveAuthor.avatarUrl : msg.avatarUrl;
          const authorColor = liveAuthor ? liveAuthor.color : msg.color;

          const canDelete =
            currentUser?.userId === msg.userId ||
            Boolean(currentUser?.isMasterAdmin) ||
            (Boolean(currentUser?.isAdmin) && !authorIsMaster);

          const reactionEntries = Object.entries(msg.reactions || {}).filter(
            ([, users]) => Array.isArray(users) && users.length > 0
          );

          // Normalize attachments (supports v5.1 attachments[] and legacy msg.image)
          const attachments =
            Array.isArray(msg.attachments) && msg.attachments.length > 0
              ? msg.attachments
              : msg.image && msg.image.url
              ? [{ ...msg.image, category: "image" }]
              : [];

          const linkUrls = extractUrlsOutsideCode(msg.text);

          return (
            <div key={msg.id}>
              {showDayDivider && (
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-discord-divider/70" />
                  <span className="text-[11px] font-semibold text-discord-muted">
                    {formatDayLabel(msg.createdAt)}
                  </span>
                  <div className="flex-1 h-px bg-discord-divider/70" />
                </div>
              )}

              <div
                className={`group relative flex gap-3 px-2 py-1 -mx-2 rounded-md hover:bg-discord-hover/50 transition ${
                  isGrouped ? "mt-0" : "mt-3"
                }`}
              >
                {/* Hover Actions */}
                <div className="hidden group-hover:flex items-center gap-0.5 absolute -top-3.5 right-2 bg-discord-darker border border-discord-divider rounded-lg px-1 py-0.5 shadow-lg z-20">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onToggleReaction(msg.id, emoji)}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-discord-active text-sm transition"
                      title={`Mit ${emoji} reagieren`}
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReactionPickerMsgId(
                        reactionPickerMsgId === msg.id ? null : msg.id
                      );
                    }}
                    title="Weitere Reaktion (inkl. eigene Emojis)"
                    className="p-1.5 rounded text-discord-muted hover:text-white hover:bg-discord-active transition"
                  >
                    <SmilePlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyTo(msg)}
                    title="Antworten"
                    className="p-1.5 rounded text-discord-muted hover:text-white hover:bg-discord-active transition"
                  >
                    <CornerUpLeft className="w-4 h-4" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteMessage(msg.id)}
                      title="Nachricht löschen"
                      className="p-1.5 rounded text-discord-muted hover:text-discord-red hover:bg-discord-active transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {reactionPickerMsgId === msg.id && (
                  <div className="absolute right-2 top-6 z-30">
                    <EmojiPicker
                      customEmojis={customEmojis}
                      currentUser={currentUser}
                      mode="reaction"
                      onSelect={(emoji) => onToggleReaction(msg.id, emoji)}
                      onCreateCustomEmoji={onCreateCustomEmoji}
                      onDeleteCustomEmoji={onDeleteCustomEmoji}
                      onClose={() => setReactionPickerMsgId(null)}
                    />
                  </div>
                )}

                {isGrouped ? (
                  <div className="w-10 shrink-0 flex items-start justify-end pr-1 pt-0.5">
                    <span className="text-[10px] text-discord-muted opacity-0 group-hover:opacity-100 select-none">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={msg.userId === "system"}
                    onClick={() => {
                      if (msg.userId !== "system") onOpenUserProfile?.(msg.userId);
                    }}
                    className="mt-0.5 shrink-0 disabled:cursor-default"
                  >
                    <Avatar
                      username={msg.username}
                      color={authorColor}
                      avatarUrl={authorAvatar}
                      size="lg"
                    />
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  {msg.replyTo && (
                    <div className="flex items-center gap-1.5 text-xs text-discord-muted mb-1 pl-2 border-l-2 border-discord-blurple/70">
                      <CornerUpLeft className="w-3 h-3 shrink-0" />
                      <span className="font-semibold text-discord-text">
                        {msg.replyTo.username}
                      </span>
                      <span className="truncate opacity-80">{msg.replyTo.text}</span>
                    </div>
                  )}

                  {!isGrouped && (
                    <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                      <button
                        type="button"
                        disabled={msg.userId === "system"}
                        onClick={() => {
                          if (msg.userId !== "system") onOpenUserProfile?.(msg.userId);
                        }}
                        className="font-semibold text-sm hover:underline disabled:no-underline disabled:cursor-default"
                        style={{
                          color:
                            msg.userId === "system"
                              ? "#8ea1e1"
                              : authorIsMaster
                              ? "#fbbf24"
                              : authorIsAdmin
                              ? "#f87171"
                              : "#ffffff",
                        }}
                      >
                        {msg.username}
                      </button>
                      {authorIsMaster && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                          <Crown className="w-2.5 h-2.5" /> Master-Admin
                        </span>
                      )}
                      {!authorIsMaster && authorIsAdmin && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] font-bold uppercase">
                          <Shield className="w-2.5 h-2.5" /> Admin
                        </span>
                      )}
                      {liveAuthor?.jobTitle && (
                        <span className="hidden sm:inline text-[11px] text-sky-400/90">
                          · {liveAuthor.jobTitle}
                        </span>
                      )}
                      {msg.userId === "system" && (
                        <span className="px-1.5 py-0.5 rounded bg-discord-blurple text-[10px] font-bold text-white uppercase">
                          SYSTEM
                        </span>
                      )}
                      <span className="text-[11px] text-discord-muted">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  )}

                  {/* Rich Text + Fenced Code Blocks + Inline Code + Custom Emojis */}
                  {msg.text && <div>{renderRichMessage(msg.text, emojiByCode)}</div>}

                  {/* Link Previews & Inline Video Embeds */}
                  {linkUrls.length > 0 && (
                    <div className="space-y-1">
                      {linkUrls.map((u) => (
                        <LinkPreviewCard key={u} url={u} />
                      ))}
                    </div>
                  )}

                  {/* Uploaded Attachments (Images, Inline Videos, Audio, PDFs, Any Files) */}
                  {attachments.length > 0 && (
                    <div className="space-y-1.5">
                      {attachments.map((att, idx) => (
                        <AttachmentItem
                          key={att.filename || idx}
                          att={att}
                          onOpenLightbox={setLightboxImage}
                        />
                      ))}
                    </div>
                  )}

                  {/* Reactions */}
                  {reactionEntries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {reactionEntries.map(([emojiKey, users]) => {
                        const iReacted = users.some(
                          (u) => u.userId === currentUser?.userId
                        );
                        const namesTooltip = users.map((u) => u.username).join(", ");
                        const isCustom = emojiKey.startsWith("custom:");
                        const customObj = isCustom ? emojiById[emojiKey.slice(7)] : null;
                        if (isCustom && !customObj) return null;

                        return (
                          <button
                            key={emojiKey}
                            type="button"
                            onClick={() => onToggleReaction(msg.id, emojiKey)}
                            title={
                              customObj
                                ? `:${customObj.shortcode}: — ${namesTooltip}`
                                : namesTooltip
                            }
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition ${
                              iReacted
                                ? "bg-discord-blurple/25 border-discord-blurple text-white"
                                : "bg-discord-darker border-discord-divider/60 text-discord-text hover:border-discord-muted"
                            }`}
                          >
                            {customObj ? (
                              <img
                                src={customObj.url}
                                alt={`:${customObj.shortcode}:`}
                                className="w-4 h-4 object-contain"
                              />
                            ) : (
                              <span>{emojiKey}</span>
                            )}
                            <span className="font-semibold">{users.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* Typing Indicator */}
      <div className="h-5 px-5 flex items-center text-xs text-discord-muted shrink-0">
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-1.5 animate-pulse">
            <span className="font-semibold text-discord-text">
              {typingUsers.map((u) => u.username).join(", ")}
            </span>
            <span>
              {typingUsers.length === 1 ? "tippt gerade..." : "tippen gerade..."}
            </span>
          </div>
        )}
      </div>

      {/* Message Input */}
      <MessageInput
        channelId={channel.id}
        channelName={channel.name}
        currentUser={currentUser}
        customEmojis={customEmojis}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        onSendMessage={onSendMessage}
        onCreateCustomEmoji={onCreateCustomEmoji}
        onDeleteCustomEmoji={onDeleteCustomEmoji}
        onTypingChange={onTypingChange}
        pendingDroppedFiles={droppedFiles}
        onClearDroppedFiles={() => setDroppedFiles([])}
      />

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-w-5xl max-h-[85vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.originalName || "Bild"}
              className="max-w-full max-h-[78vh] rounded-lg shadow-2xl object-contain"
            />
            <div className="mt-3 flex items-center gap-4 text-sm">
              <span className="text-discord-muted truncate max-w-xs">
                {lightboxImage.originalName || "Bild"}
              </span>
              <a
                href={getDownloadUrl(lightboxImage)}
                download={lightboxImage.originalName || "bild.png"}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover text-white font-medium transition"
              >
                <Download className="w-4 h-4" />
                <span>Speichern</span>
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="px-3 py-1.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-text transition"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
