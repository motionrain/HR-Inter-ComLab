"use client";

import { useState } from "react";
import { Hash, X } from "lucide-react";

export default function CreateChannelModal({ isOpen, onClose, onCreate }) {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const previewSlug = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9äöüß\-_]/gi, "");

  function handleSubmit(e) {
    e.preventDefault();
    if (!previewSlug) {
      setError("Bitte gib einen Channel-Namen ein.");
      return;
    }
    setSubmitting(true);
    setError("");
    onCreate({ name: previewSlug, topic: topic.trim() }, (res) => {
      setSubmitting(false);
      if (res?.error) {
        setError(res.error);
      } else {
        setName("");
        setTopic("");
        onClose();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-discord-divider">
          <h2 className="font-bold text-white text-lg">Neuen Channel erstellen</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
              Channel-Name
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-discord-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. werkstatt, projekte, gaming"
                maxLength={32}
                autoFocus
                className="w-full bg-discord-darkest text-white pl-9 pr-3 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
              />
            </div>
            {previewSlug && (
              <p className="text-xs text-discord-muted mt-1">
                Vorschau: <span className="text-discord-text font-medium">#{previewSlug}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
              Beschreibung / Thema (optional)
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Worum geht es in diesem Channel?"
              maxLength={140}
              className="w-full bg-discord-darkest text-white px-3 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-discord-red/20 border border-discord-red/40 text-red-200 text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-discord-text hover:underline"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting || !previewSlug}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-50 text-white transition"
            >
              {submitting ? "Erstelle..." : "Channel erstellen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
