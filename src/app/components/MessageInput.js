"use client";

import { useState, useRef, useEffect } from "react";
import {
  PlusCircle,
  Smile,
  SendHorizontal,
  X,
  Image as ImageIcon,
  Film,
  Music,
  FileText,
  FileArchive,
  FileCode2,
  File,
  Code2,
  CornerUpLeft,
  Loader2,
  StopCircle,
} from "lucide-react";
import EmojiPicker from "./EmojiPicker";

const CODE_LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "bash", label: "Bash / Linux" },
  { id: "powershell", label: "PowerShell" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "json", label: "JSON" },
  { id: "sql", label: "SQL" },
  { id: "java", label: "Java" },
  { id: "cpp", label: "C / C++" },
  { id: "yaml", label: "YAML / Config" },
  { id: "text", label: "Plaintext" },
];

function formatFileSize(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getFileCategoryClient(file) {
  const name = (file?.name || "").toLowerCase();
  const type = (file?.type || "").toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop() : "";
  if (type.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif"].includes(ext)) return "image";
  if (type.startsWith("video/") || ["mp4", "m4v", "webm", "mov", "ogv", "mkv"].includes(ext)) return "video";
  if (type.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "flac", "aac"].includes(ext)) return "audio";
  if (type === "application/pdf" || ext === "pdf") return "pdf";
  if (["zip", "rar", "7z", "tar", "gz", "tgz", "iso"].includes(ext)) return "archive";
  if (["js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "sh", "bat", "ps1", "json", "html", "css", "sql", "md", "yaml", "yml"].includes(ext)) return "code";
  return "file";
}

function CategoryIcon({ category }) {
  switch (category) {
    case "image":
      return <ImageIcon className="w-4 h-4 text-discord-blurple shrink-0" />;
    case "video":
      return <Film className="w-4 h-4 text-sky-400 shrink-0" />;
    case "audio":
      return <Music className="w-4 h-4 text-emerald-400 shrink-0" />;
    case "pdf":
      return <FileText className="w-4 h-4 text-red-400 shrink-0" />;
    case "archive":
      return <FileArchive className="w-4 h-4 text-amber-400 shrink-0" />;
    case "code":
      return <FileCode2 className="w-4 h-4 text-indigo-400 shrink-0" />;
    default:
      return <File className="w-4 h-4 text-discord-muted shrink-0" />;
  }
}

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
  pendingDroppedFiles,
  onClearDroppedFiles,
}) {
  const [text, setText] = useState("");
  // Each queued item: { id, file, category, previewUrl }
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null); // { fileIndex, totalFiles, filename, loaded, total, pct }
  const [uploadError, setUploadError] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);

  // Code Block Composer Popover
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [codeLang, setCodeLang] = useState("javascript");
  const [codeBody, setCodeBody] = useState("");

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const activeXhrRef = useRef(null);
  const queuedFilesRef = useRef(queuedFiles);

  useEffect(() => {
    queuedFilesRef.current = queuedFiles;
  }, [queuedFiles]);

  // Receive dropped files from ChatArea
  useEffect(() => {
    if (pendingDroppedFiles && pendingDroppedFiles.length > 0) {
      addFilesToQueue(pendingDroppedFiles);
      onClearDroppedFiles?.();
    }
  }, [pendingDroppedFiles]);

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

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of queuedFilesRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      if (activeXhrRef.current) {
        try {
          activeXhrRef.current.abort();
        } catch (_) {}
      }
    };
  }, []);

  function addFilesToQueue(fileList) {
    setUploadError("");
    const arr = Array.from(fileList || []).filter(Boolean);
    if (arr.length === 0) return;

    setQueuedFiles((prev) => {
      const remainingSlots = Math.max(0, 12 - prev.length);
      if (remainingSlots === 0) {
        setUploadError("Maximal 12 Dateien pro Nachricht möglich.");
        return prev;
      }
      const toAdd = arr.slice(0, remainingSlots).map((file) => {
        const category = getFileCategoryClient(file);
        const previewUrl = category === "image" ? URL.createObjectURL(file) : "";
        return {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          file,
          category,
          previewUrl,
        };
      });
      return [...prev, ...toAdd];
    });
  }

  function removeQueuedFile(id) {
    setQueuedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }

  function clearAllFiles() {
    setQueuedFiles((prev) => {
      for (const item of prev) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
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

  function uploadSingleFileWithProgress(file, fileIndex, totalFiles) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      activeXhrRef.current = xhr;

      xhr.open("POST", "/api/upload", true);
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.setRequestHeader("X-Upload-Kind", "file");
      xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name || "datei"));
      xhr.setRequestHeader("X-Channel-Id", channelId || "");

      xhr.upload.onprogress = (ev) => {
        const total = ev.lengthComputable ? ev.total : file.size || 1;
        const loaded = ev.loaded || 0;
        const pct = Math.min(100, Math.round((loaded / Math.max(1, total)) * 100));
        setUploadProgress({
          fileIndex,
          totalFiles,
          filename: file.name || "Datei",
          loaded,
          total,
          pct,
        });
      };

      xhr.onload = () => {
        activeXhrRef.current = null;
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data);
          } else {
            reject(new Error(data.error || `Upload fehlgeschlagen (${xhr.status}).`));
          }
        } catch (_) {
          reject(new Error(`Upload fehlgeschlagen (${xhr.status}).`));
        }
      };

      xhr.onerror = () => {
        activeXhrRef.current = null;
        reject(new Error("Netzwerkfehler beim Hochladen."));
      };

      xhr.onabort = () => {
        activeXhrRef.current = null;
        reject(new Error("Upload abgebrochen."));
      };

      xhr.send(file);
    });
  }

  function handleAbortUpload() {
    if (activeXhrRef.current) {
      try {
        activeXhrRef.current.abort();
      } catch (_) {}
    }
  }

  async function handleSubmit(e) {
    if (e) e.preventDefault();
    if (uploading) return;
    const trimmed = text.trim();
    if (!trimmed && queuedFiles.length === 0) return;

    setUploadError("");
    const uploadedAttachments = [];

    if (queuedFiles.length > 0) {
      setUploading(true);
      try {
        for (let i = 0; i < queuedFiles.length; i++) {
          const item = queuedFiles[i];
          setUploadProgress({
            fileIndex: i + 1,
            totalFiles: queuedFiles.length,
            filename: item.file.name || "Datei",
            loaded: 0,
            total: item.file.size || 0,
            pct: 0,
          });
          const uploaded = await uploadSingleFileWithProgress(
            item.file,
            i + 1,
            queuedFiles.length
          );
          uploadedAttachments.push(uploaded);
        }
      } catch (err) {
        setUploadError(err.message || "Fehler beim Hochladen.");
        setUploading(false);
        setUploadProgress(null);
        return;
      } finally {
        setUploading(false);
        setUploadProgress(null);
      }
    }

    let replyPreviewText = "";
    if (replyTo) {
      if (replyTo.text) {
        replyPreviewText = replyTo.text.slice(0, 90);
      } else if (replyTo.attachments?.length > 0) {
        const first = replyTo.attachments[0];
        replyPreviewText =
          first.category === "video"
            ? `🎬 ${first.originalName}`
            : first.category === "image"
            ? `📷 ${first.originalName}`
            : `📎 ${first.originalName}`;
      } else if (replyTo.image) {
        replyPreviewText = "📷 Bild";
      }
    }

    onSendMessage({
      text: trimmed,
      attachments: uploadedAttachments,
      replyTo: replyTo
        ? {
            id: replyTo.id,
            username: replyTo.username,
            text: replyPreviewText,
          }
        : null,
    });

    setText("");
    clearAllFiles();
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
    const pastedFiles = [];
    for (const item of items) {
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      addFilesToQueue(pastedFiles);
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

  function handleInsertCodeBlock(sendImmediately = false) {
    const cleanCode = codeBody.replace(/\r\n/g, "\n").replace(/\n+$/, "");
    if (!cleanCode.trim()) return;
    const fenced = "```" + codeLang + "\n" + cleanCode + "\n```";
    const combined = text.trim() ? `${text.trim()}\n${fenced}` : fenced;

    setCodeBody("");
    setShowCodeModal(false);

    if (sendImmediately && queuedFiles.length === 0) {
      onSendMessage({
        text: combined,
        attachments: [],
        replyTo: replyTo
          ? {
              id: replyTo.id,
              username: replyTo.username,
              text: replyTo.text ? replyTo.text.slice(0, 90) : "📎 Anhang",
            }
          : null,
      });
      setText("");
      stopTypingNow();
      if (replyTo) onCancelReply();
    } else {
      setText(combined);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.style.height = "auto";
          textareaRef.current.style.height =
            Math.min(textareaRef.current.scrollHeight, 160) + "px";
        }
      });
    }
  }

  return (
    <div className="px-3 sm:px-4 pb-3 sm:pb-4 pt-1 shrink-0 relative">
      {/* Emoji Picker Popover */}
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

      {/* Code Block Composer Popover */}
      {showCodeModal && (
        <div className="mb-2 rounded-xl bg-discord-darker border border-discord-divider shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-discord-darkest/80 border-b border-discord-divider">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-bold text-white">Code-Block einbetten</span>
              <select
                value={codeLang}
                onChange={(e) => setCodeLang(e.target.value)}
                className="bg-discord-darker text-xs text-white px-2 py-1 rounded-md border border-discord-divider outline-none focus:border-discord-blurple"
              >
                {CODE_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowCodeModal(false)}
              className="p-1 rounded text-discord-muted hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2.5">
            <textarea
              rows={6}
              value={codeBody}
              onChange={(e) => setCodeBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const start = e.target.selectionStart;
                  const end = e.target.selectionEnd;
                  const next = codeBody.slice(0, start) + "  " + codeBody.slice(end);
                  setCodeBody(next);
                  requestAnimationFrame(() => {
                    e.target.selectionStart = e.target.selectionEnd = start + 2;
                  });
                }
              }}
              placeholder="Code hier einfügen oder tippen... (Tipp: Du kannst auch direkt ```js ... ``` im Chat schreiben)"
              autoFocus
              className="w-full bg-[#18191c] text-[#e6edf3] font-mono text-xs p-3 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple resize-y leading-relaxed"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleInsertCodeBlock(false)}
                disabled={!codeBody.trim()}
                className="px-3 py-1.5 rounded-lg bg-discord-active hover:bg-discord-hover disabled:opacity-40 text-white text-xs font-medium transition"
              >
                In Eingabefeld einfügen
              </button>
              <button
                type="button"
                onClick={() => handleInsertCodeBlock(true)}
                disabled={!codeBody.trim()}
                className="px-3.5 py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white text-xs font-semibold transition"
              >
                Direkt senden
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Error */}
      {uploadError && (
        <div className="mb-2 px-3 py-2 rounded-lg bg-discord-red/20 border border-discord-red/40 text-red-200 text-xs flex items-center justify-between">
          <span>{uploadError}</span>
          <button onClick={() => setUploadError("")} className="ml-2 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Live Upload Progress Bar (great for large videos / ZIPs / ISOs in LAN!) */}
      {uploading && uploadProgress && (
        <div className="mb-2 px-3.5 py-2.5 rounded-xl bg-discord-darker border border-discord-blurple/50 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-white font-medium truncate">
              Lade hoch ({uploadProgress.fileIndex}/{uploadProgress.totalFiles}):{" "}
              <span className="text-sky-300">{uploadProgress.filename}</span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-discord-muted">
                {formatFileSize(uploadProgress.loaded)} / {formatFileSize(uploadProgress.total)} (
                {uploadProgress.pct}%)
              </span>
              <button
                type="button"
                onClick={handleAbortUpload}
                title="Upload abbrechen"
                className="text-discord-red hover:text-red-300 flex items-center gap-1 font-semibold"
              >
                <StopCircle className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-discord-darkest overflow-hidden">
            <div
              className="h-full bg-discord-blurple transition-all duration-150"
              style={{ width: `${uploadProgress.pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Reply Banner */}
      {replyTo && (
        <div className="flex items-center justify-between px-3.5 py-2 bg-discord-darker rounded-t-xl border-b border-discord-divider text-xs text-discord-muted">
          <div className="flex items-center gap-2 min-w-0">
            <CornerUpLeft className="w-3.5 h-3.5 text-discord-blurple shrink-0" />
            <span className="truncate">
              Antwort an <strong className="text-white">{replyTo.username}</strong>:{" "}
              <span className="opacity-80">
                {replyTo.text
                  ? replyTo.text.slice(0, 70)
                  : replyTo.attachments?.[0]?.originalName || "📷 Anhang"}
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

      {/* Queued Attachments Bar (Images, Videos, Audio, Any Files) */}
      {queuedFiles.length > 0 && (
        <div
          className={`px-3 py-2.5 bg-discord-darker border-b border-discord-divider flex items-center gap-2.5 overflow-x-auto ${
            replyTo ? "" : "rounded-t-xl"
          }`}
        >
          {queuedFiles.map((item) => (
            <div
              key={item.id}
              className="relative flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-discord-darkest border border-discord-divider shrink-0 max-w-[230px]"
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="w-11 h-11 object-cover rounded-lg border border-discord-divider shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-discord-darker flex items-center justify-center shrink-0">
                  <CategoryIcon category={item.category} />
                </div>
              )}
              <div className="min-w-0 pr-3">
                <div className="text-xs font-medium text-white truncate">{item.file.name}</div>
                <div className="text-[10px] text-discord-muted">
                  {formatFileSize(item.file.size)}
                </div>
              </div>
              {!uploading && (
                <button
                  type="button"
                  onClick={() => removeQueuedFile(item.id)}
                  title="Entfernen"
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-discord-red text-white flex items-center justify-center shadow"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Main Composer Box */}
      <form
        onSubmit={handleSubmit}
        className={`flex items-end gap-1.5 sm:gap-2 bg-discord-input px-3 py-2 shadow-sm ${
          replyTo || queuedFiles.length > 0 ? "rounded-b-xl" : "rounded-xl"
        }`}
      >
        {/* Accepts ALL file types & multiple files! */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFilesToQueue(e.target.files);
            e.target.value = "";
          }}
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          title="Beliebige Dateien, Videos oder Bilder anhängen (unbegrenzte Größe im LAN)"
          className="p-1.5 text-discord-muted hover:text-white transition shrink-0 mb-0.5 disabled:opacity-40"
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
            e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px";
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={`Nachricht, Link oder \`\`\`Code\`\`\` an #${channelName} senden...`}
          className="flex-1 bg-transparent text-sm sm:text-[15px] text-white placeholder-discord-muted outline-none resize-none py-1.5 max-h-40 leading-snug"
        />

        <button
          type="button"
          onClick={() => setShowCodeModal((prev) => !prev)}
          title="Code-Block einbetten"
          className={`p-1.5 transition shrink-0 mb-0.5 ${
            showCodeModal ? "text-indigo-400" : "text-discord-muted hover:text-white"
          }`}
        >
          <Code2 className="w-5 h-5" />
        </button>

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
          disabled={uploading || (!text.trim() && queuedFiles.length === 0)}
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
