"use client";

import { useEffect, useRef, useState } from "react";
import {
  Hash,
  Menu,
  QrCode,
  Search,
  X,
  SmilePlus,
  CornerUpLeft,
  Trash2,
  Download,
  Upload,
} from "lucide-react";
import EmojiPicker from "./EmojiPicker";
import MessageInput from "./MessageInput";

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

function renderMessageText(text) {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 hover:underline break-all"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function ChatArea({
  channel,
  messages,
  currentUser,
  typingUsers,
  onOpenMobileMenu,
  onOpenShare,
  onSendMessage,
  onDeleteMessage,
  onToggleReaction,
  onTypingChange,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState(null);

  const bottomRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const prevChannelIdRef = useRef(null);

  const filteredMessages = searchQuery.trim()
    ? messages.filter(
        (m) =>
          (m.text || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          (m.username || "").toLowerCase().includes(searchQuery.toLowerCase())
      )
    : messages;

  // Scroll to bottom on new messages or channel switch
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

  // Close reaction picker on outside click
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
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setDroppedFile(file);
    }
  }

  if (!channel) {
    return (
      <div className="flex-1 flex items-center justify-center text-discord-muted">
        Wähle links einen Channel aus.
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
      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-discord-blurple/25 backdrop-blur-sm border-4 border-dashed border-discord-blurple m-3 rounded-2xl flex flex-col items-center justify-center pointer-events-none">
          <div className="bg-discord-darkest px-6 py-4 rounded-2xl shadow-2xl flex flex-col items-center gap-2">
            <Upload className="w-10 h-10 text-discord-blurple" />
            <div className="text-white font-bold text-lg">
              Bild in #{channel.name} hochladen
            </div>
            <div className="text-xs text-discord-muted">
              Einfach loslassen (PNG, JPG, GIF, WEBP)
            </div>
          </div>
        </div>
      )}

      {/* Top Channel Bar */}
      <header className="h-14 px-3 sm:px-4 border-b border-discord-darkest flex items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-1.5 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover"
            title="Menü öffnen"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Hash className="w-5 h-5 text-discord-muted shrink-0" />
          <h2 className="font-bold text-white text-base truncate">{channel.name}</h2>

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
              title="Nachrichten durchsuchen"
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
        {/* Channel Welcome Hero */}
        {!searchQuery && (
          <div className="pb-6 mb-4 border-b border-discord-divider/60">
            <div className="w-14 h-14 rounded-full bg-discord-active flex items-center justify-center mb-3">
              <Hash className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-white">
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

          const isOwn = currentUser?.userId === msg.userId;
          const reactionEntries = Object.entries(msg.reactions || {}).filter(
            ([, users]) => Array.isArray(users) && users.length > 0
          );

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
                {/* Floating Hover Action Toolbar */}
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
                    title="Weitere Reaktion"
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
                  {isOwn && (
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

                {/* Reaction Emoji Picker Popover */}
                {reactionPickerMsgId === msg.id && (
                  <div className="absolute right-2 top-6 z-30">
                    <EmojiPicker
                      onSelect={(emoji) => onToggleReaction(msg.id, emoji)}
                      onClose={() => setReactionPickerMsgId(null)}
                    />
                  </div>
                )}

                {/* Avatar or Compact Timestamp */}
                {isGrouped ? (
                  <div className="w-10 shrink-0 flex items-start justify-end pr-1 pt-0.5">
                    <span className="text-[10px] text-discord-muted opacity-0 group-hover:opacity-100 select-none">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                ) : (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-sm shrink-0 mt-0.5 shadow-sm"
                    style={{ backgroundColor: msg.color || "#5865f2" }}
                  >
                    {(msg.username || "?").slice(0, 2).toUpperCase()}
                  </div>
                )}

                {/* Message Content */}
                <div className="min-w-0 flex-1">
                  {/* Reply Preview */}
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
                    <div className="flex items-baseline gap-2 mb-0.5">
                      <span
                        className="font-semibold text-sm hover:underline cursor-default"
                        style={{ color: msg.userId === "system" ? "#8ea1e1" : "#ffffff" }}
                      >
                        {msg.username}
                      </span>
                      {msg.userId === "system" && (
                        <span className="px-1.5 py-0.5 rounded bg-discord-blurple text-[10px] font-bold text-white uppercase">
                          BOT
                        </span>
                      )}
                      <span className="text-[11px] text-discord-muted">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  )}

                  {msg.text && (
                    <p className="text-sm sm:text-[15px] text-discord-text whitespace-pre-wrap break-words leading-relaxed">
                      {renderMessageText(msg.text)}
                    </p>
                  )}

                  {/* Image Attachment */}
                  {msg.image && msg.image.url && (
                    <div className="mt-2">
                      <img
                        src={msg.image.url}
                        alt={msg.image.originalName || "Hochgeladenes Bild"}
                        onClick={() => setLightboxImage(msg.image)}
                        className="max-w-full sm:max-w-md max-h-80 rounded-xl border border-discord-divider/60 cursor-zoom-in hover:brightness-105 transition shadow-md object-contain bg-discord-darkest/50"
                        loading="lazy"
                      />
                    </div>
                  )}

                  {/* Reactions Bar */}
                  {reactionEntries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {reactionEntries.map(([emoji, users]) => {
                        const iReacted = users.some(
                          (u) => u.userId === currentUser?.userId
                        );
                        const namesTooltip = users.map((u) => u.username).join(", ");
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onToggleReaction(msg.id, emoji)}
                            title={namesTooltip}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition ${
                              iReacted
                                ? "bg-discord-blurple/25 border-discord-blurple text-white"
                                : "bg-discord-darker border-discord-divider/60 text-discord-text hover:border-discord-muted"
                            }`}
                          >
                            <span>{emoji}</span>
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
        channelName={channel.name}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        onSendMessage={onSendMessage}
        onTypingChange={onTypingChange}
        pendingDroppedFile={droppedFile}
        onClearDroppedFile={() => setDroppedFile(null)}
      />

      {/* Image Lightbox Modal */}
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
                href={lightboxImage.url}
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
