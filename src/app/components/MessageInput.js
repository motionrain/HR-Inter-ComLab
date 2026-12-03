"use client";

import { useState, useRef, useEffect } from "react";
import {
  PlusCircle,
  Smile,
  SendHorizontal,
  X,
  Image as ImageIcon,
  CornerUpLeft,
  Loader2,
} from "lucide-react";
import EmojiPicker from "./EmojiPicker";

export default function MessageInput({
  channelId,
  channelName,
  currentUser,
  customEmojis = [],
  replyTo,
  onCancelReply,
  onSendMessage,
  onCreateCustomEmoji,
  onDeleteCustomEmoji,
  onTypingChange,
  pendingDroppedFile,
  onClearDroppedFile,
}) {
  const [text, setText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    if (pendingDroppedFile) {
      handleFileSelect(pendingDroppedFile);
      onClearDroppedFile();
    }
  }, [pendingDroppedFile]);

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  useEffect(() => {
    function handleOutside() {
      setShowEmoji(false);
    }
    if (showEmoji) {
      window.addEventListener("click", handleOutside);
      return () => window.removeEventListener("click", handleOutside);
    }
  }, [showEmoji]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileSelect(file) {
    if (!file) return;
    setUploadError("");
    if (!file.type.startsWith("image/")) {
      setUploadError("Bitte nur Bilddateien (PNG, JPG, GIF, WEBP) auswählen.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError("Das Bild darf maximal 15 MB groß sein.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl("");
    setUploadError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function triggerTyping() {
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingChange(true);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      onTypingChange(false);
    }, 2000);
  }

  function stopTypingNow() {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(false);
    }
  }

  async function handleSubmit(e) {
    if (e) e.preventDefault();
    if (uploading) return;
    const trimmed = text.trim();
    if (!trimmed && !selectedFile) return;

    setUploadError("");
    let uploadedImage = null;

    if (selectedFile) {
      setUploading(true);
      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: {
            "Content-Type": selectedFile.type,
            "X-Upload-Kind": "image",
            "X-File-Name": encodeURIComponent(selectedFile.name || "bild.png"),
            "X-Channel-Id": channelId || "",
          },
          body: selectedFile,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Upload fehlgeschlagen.");
        }
        uploadedImage = data;
      } catch (err) {
        setUploadError(err.message || "Fehler beim Hochladen.");
        setUploading(false);
        return;
      } finally {
        setUploading(false);
      }
    }

    onSendMessage({
      text: trimmed,
      image: uploadedImage,
      replyTo: replyTo
        ? {
            id: replyTo.id,
            username: replyTo.username,
            text: replyTo.text || (replyTo.image ? "📷 Bild" : ""),
          }
        : null,
    });

    setText("");
    clearFile();
    stopTypingNow();
    if (replyTo) onCancelReply();
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  function handlePaste(e) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleFileSelect(file);
          return;
        }
      }
    }
  }

  function insertEmoji(emoji) {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const nextVal = text.slice(0, start) + emoji + text.slice(end);
    setText(nextVal);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className="px-3 sm:px-4 pb-3 sm:pb-4 pt-1 shrink-0 relative">
      {showEmoji && (
        <div className="absolute bottom-full right-3 sm:right-4 mb-2 z-30">
          <EmojiPicker
            customEmojis={customEmojis}
            currentUser={currentUser}
            mode="message"
            onSelect={insertEmoji}
            onCreateCustomEmoji={onCreateCustomEmoji}
            onDeleteCustomEmoji={onDeleteCustomEmoji}
          />
        </div>
      )}

      {uploadError && (
        <div className="mb-2 px-3 py-2 rounded-lg bg-discord-red/20 border border-discord-red/40 text-red-200 text-xs flex items-center justify-between">
          <span>{uploadError}</span>
          <button onClick={() => setUploadError("")} className="ml-2 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {replyTo && (
        <div className="flex items-center justify-between px-3.5 py-2 bg-discord-darker rounded-t-xl border-b border-discord-divider text-xs text-discord-muted">
          <div className="flex items-center gap-2 min-w-0">
            <CornerUpLeft className="w-3.5 h-3.5 text-discord-blurple shrink-0" />
            <span className="truncate">
              Antwort an <strong className="text-white">{replyTo.username}</strong>:{" "}
              <span className="opacity-80">
                {replyTo.text ? replyTo.text.slice(0, 70) : "📷 Bild"}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-0.5 text-discord-muted hover:text-white ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {selectedFile && previewUrl && (
        <div
          className={`px-3.5 py-2.5 bg-discord-darker border-b border-discord-divider flex items-center gap-3 ${
            replyTo ? "" : "rounded-t-xl"
          }`}
        >
          <div className="relative group">
            <img
              src={previewUrl}
              alt="Vorschau"
              className="h-16 w-16 object-cover rounded-lg border border-discord-divider"
            />
            <button
              type="button"
              onClick={clearFile}
              title="Bild entfernen"
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-discord-red text-white flex items-center justify-center shadow"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="min-w-0 text-xs">
            <div className="text-white font-medium truncate flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-discord-blurple shrink-0" />
              <span className="truncate">{selectedFile.name || "Zwischenablage-Bild"}</span>
            </div>
            <div className="text-discord-muted mt-0.5">
              {(selectedFile.size / 1024).toFixed(1)} KB · Bereit zum Senden
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`flex items-end gap-2 bg-discord-input px-3 py-2 shadow-sm ${
          replyTo || selectedFile ? "rounded-b-xl" : "rounded-xl"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Bild hochladen (oder Drag & Drop / Strg+V)"
          className="p-1.5 text-discord-muted hover:text-white transition shrink-0 mb-0.5"
        >
          <PlusCircle className="w-5 h-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            triggerTyping();
            e.target.style.height = "auto";
            e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={`Nachricht an #${channelName} senden...`}
          className="flex-1 bg-transparent text-sm sm:text-[15px] text-white placeholder-discord-muted outline-none resize-none py-1.5 max-h-36 leading-snug"
        />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowEmoji((prev) => !prev);
          }}
          title="Emoji & eigene Emojis"
          className={`p-1.5 transition shrink-0 mb-0.5 ${
            showEmoji ? "text-discord-yellow" : "text-discord-muted hover:text-white"
          }`}
        >
          <Smile className="w-5 h-5" />
        </button>

        <button
          type="submit"
          disabled={uploading || (!text.trim() && !selectedFile)}
          title="Senden (Enter)"
          className="p-2 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 disabled:hover:bg-discord-blurple text-white transition shrink-0"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <SendHorizontal className="w-4 h-4" />
          )}
        </button>
      </form>
    </div>
  );
}
