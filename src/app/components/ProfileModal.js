"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";

const AVATAR_COLORS = [
  "#5865f2",
  "#23a559",
  "#e67e22",
  "#e91e63",
  "#9b59b6",
  "#1abc9c",
  "#3498db",
  "#f1c40f",
  "#e74c3c",
  "#00bcd4",
];

export default function ProfileModal({ isOpen, canClose, currentUser, onSave, onClose }) {
  const [username, setUsername] = useState(currentUser?.username || "");
  const [color, setColor] = useState(currentUser?.color || AVATAR_COLORS[0]);

  useEffect(() => {
    if (isOpen) {
      setUsername(currentUser?.username || "");
      setColor(currentUser?.color || AVATAR_COLORS[0]);
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const trimmed = username.trim();
  const initials = (trimmed || "?").slice(0, 2).toUpperCase();

  function handleSubmit(e) {
    e.preventDefault();
    if (!trimmed) return;
    onSave({ username: trimmed.slice(0, 32), color });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={canClose ? onClose : undefined}
    >
      <div
        className="w-full max-w-md bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-discord-divider bg-discord-darkest/50">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.svg"
              alt="HR inter ComLab Logo"
              className="w-10 h-10 rounded-xl shrink-0 shadow"
            />
            <div>
              <h2 className="font-bold text-white text-base">
                {canClose ? "Profil bearbeiten" : "Willkommen bei HR inter ComLab"}
              </h2>
              <p className="text-xs text-discord-muted">
                Wähle deinen Anzeigenamen für den lokalen Chat
              </p>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Preview */}
          <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-discord-darkest/70 border border-discord-divider/60">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-white text-lg shrink-0 shadow"
              style={{ backgroundColor: color }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">
                {trimmed || "Dein Name"}
              </div>
              <div className="text-xs text-discord-green flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-discord-green inline-block" />
                Online im lokalen Netzwerk
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
              Dein Name / Spitzname
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="z.B. Hans, Sarah, Technik-PC..."
              maxLength={32}
              autoFocus
              className="w-full bg-discord-darkest text-white px-3.5 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-2">
              Avatar-Farbe
            </label>
            <div className="flex flex-wrap gap-2.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full transition transform ${
                    color === c
                      ? "ring-2 ring-white ring-offset-2 ring-offset-discord-darker scale-110"
                      : "hover:scale-105 opacity-85 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={!trimmed}
            className="w-full py-2.5 rounded-lg font-semibold text-sm bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white transition"
          >
            {canClose ? "Speichern" : "Chat betreten"}
          </button>
        </form>
      </div>
    </div>
  );
}
