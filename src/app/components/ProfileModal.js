"use client";

import { useState, useEffect, useRef } from "react";
import {
  X,
  Crown,
  Shield,
  Lock,
  Camera,
  Trash2,
  Briefcase,
  Quote,
  FileText,
  Sparkles,
  Loader2,
} from "lucide-react";
import Avatar, { PRESENCE_META } from "./Avatar";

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

const PRESENCE_OPTIONS = ["online", "away", "busy", "dnd", "invisible"];

export default function ProfileModal({ isOpen, currentUser, roles = [], onSave, onClose }) {
  const [username, setUsername] = useState("");
  const [color, setColor] = useState(AVATAR_COLORS[0]);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [jobTitle, setJobTitle] = useState("");
  const [dailyQuote, setDailyQuote] = useState("");
  const [bio, setBio] = useState("");
  const [presence, setPresence] = useState("online");
  const [customStatus, setCustomStatus] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && currentUser) {
      setUsername(currentUser.username || "");
      setColor(currentUser.color || AVATAR_COLORS[0]);
      setAvatarUrl(currentUser.avatarUrl || null);
      setJobTitle(currentUser.jobTitle || "");
      setDailyQuote(currentUser.dailyQuote || "");
      setBio(currentUser.bio || "");
      setPresence(currentUser.presence || "online");
      setCustomStatus(currentUser.customStatus || "");
      setNewPassword("");
      setError("");
    }
  }, [isOpen, currentUser]);

  if (!isOpen || !currentUser) return null;

  const trimmed = username.trim();
  const userRoles = roles.filter((r) => (currentUser.roleIds || []).includes(r.id));

  async function handleAvatarUpload(file) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Bitte nur Bilddateien (PNG, JPG, GIF, WEBP) als Profilbild auswählen.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profilbild darf maximal 5 MB groß sein.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: {
          "Content-Type": file.type,
          "X-Upload-Kind": "avatar",
          "X-File-Name": encodeURIComponent(file.name || "avatar.png"),
        },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload fehlgeschlagen.");
      setAvatarUrl(data.url);
    } catch (err) {
      setError(err.message || "Profilbild konnte nicht hochgeladen werden.");
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (trimmed.length < 2) {
      setError("Benutzername muss mindestens 2 Zeichen lang sein.");
      return;
    }
    if (newPassword && newPassword.length < 4) {
      setError("Neues Passwort muss mindestens 4 Zeichen lang sein.");
      return;
    }
    setSaving(true);
    setError("");
    onSave(
      {
        username: trimmed.slice(0, 32),
        color,
        avatarUrl,
        jobTitle: jobTitle.trim(),
        dailyQuote: dailyQuote.trim(),
        bio: bio.trim(),
        presence,
        customStatus: customStatus.trim(),
        newPassword: newPassword || undefined,
      },
      (res) => {
        setSaving(false);
        if (res?.error) setError(res.error);
        else onClose();
      }
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-discord-divider bg-discord-darkest/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.svg"
              alt="HR inter ComLab Logo"
              className="w-9 h-9 rounded-xl shrink-0 shadow"
            />
            <div>
              <h2 className="font-bold text-white text-base">Benutzer-Einstellungen</h2>
              <p className="text-xs text-discord-muted">
                Profilbild, Position, Tagesspruch &amp; Status
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Avatar Upload & Live Preview Card */}
          <div className="p-4 rounded-xl bg-discord-darkest/75 border border-discord-divider/70 flex flex-col sm:flex-row items-center gap-4">
            <div className="relative group shrink-0">
              <Avatar
                username={trimmed || "?"}
                color={color}
                avatarUrl={avatarUrl}
                size="xl"
                showPresence
                presence={presence}
                borderColor="border-discord-darkest"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                title="Profilbild hochladen"
                className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition"
              >
                {uploadingAvatar ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Camera className="w-5 h-5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleAvatarUpload(e.target.files[0]);
                }}
              />
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="font-bold text-white text-base flex items-center justify-center sm:justify-start gap-1.5">
                {currentUser.isMasterAdmin ? (
                  <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                ) : currentUser.isAdmin ? (
                  <Shield className="w-4 h-4 text-red-400 shrink-0" />
                ) : null}
                <span className="truncate">{trimmed || "Dein Name"}</span>
              </div>
              {jobTitle.trim() && (
                <div className="text-xs text-sky-400 truncate mt-0.5">{jobTitle.trim()}</div>
              )}
              <div className="flex flex-wrap justify-center sm:justify-start gap-1 mt-1.5">
                {userRoles.map((r) => (
                  <span
                    key={r.id}
                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-discord-darker border border-discord-divider"
                    style={{ color: r.color }}
                  >
                    {r.name}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover text-white text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{uploadingAvatar ? "Lade hoch..." : "Profilbild wählen"}</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-muted hover:text-discord-red text-xs font-medium flex items-center gap-1 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Entfernen</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Status & Custom Status */}
          <div className="p-3.5 rounded-xl bg-discord-darkest/60 border border-discord-divider space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted">
              Online-Status
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {PRESENCE_OPTIONS.map((key) => {
                const meta = PRESENCE_META[key];
                const active = presence === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPresence(key)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium border flex items-center gap-2 transition ${
                      active
                        ? "bg-discord-blurple/25 border-discord-blurple text-white"
                        : "bg-discord-darker border-discord-divider text-discord-muted hover:text-white"
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-discord-muted mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Benutzerdefinierter Status</span>
              </label>
              <input
                type="text"
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value)}
                placeholder="z.B. In der Werkstatt 🔧, Mittagspause bis 13:00..."
                maxLength={80}
                className="w-full bg-discord-darker text-white px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
              />
            </div>
          </div>

          {/* Personal Info: Job Title, Daily Quote, Bio */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                  Benutzername
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={32}
                  className="w-full bg-discord-darkest text-white px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5 flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-sky-400" />
                  <span>Position bei der Arbeit</span>
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="z.B. IT-Leitung, Technik, Büro..."
                  maxLength={60}
                  className="w-full bg-discord-darkest text-white px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5 flex items-center gap-1">
                <Quote className="w-3.5 h-3.5 text-amber-400" />
                <span>Mein Tagesspruch</span>
              </label>
              <input
                type="text"
                value={dailyQuote}
                onChange={(e) => setDailyQuote(e.target.value)}
                placeholder="z.B. Erst Kaffee, dann Probleme lösen!"
                maxLength={140}
                className="w-full bg-discord-darkest text-white px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-discord-muted" />
                <span>Über mich / Kurzinfo (optional)</span>
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Zuständigkeiten, Raumnummer, Durchwahl oder Motto..."
                maxLength={240}
                className="w-full bg-discord-darkest text-white px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm resize-none"
              />
            </div>
          </div>

          {/* Avatar Fallback Color & Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-2">
                Profil-Farbe
              </label>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full transition ${
                      color === c
                        ? "ring-2 ring-white ring-offset-2 ring-offset-discord-darker scale-110"
                        : "opacity-80 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                Neues Passwort (optional)
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-discord-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leer = unverändert"
                  className="w-full bg-discord-darkest text-white pl-8 pr-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-discord-red/20 border border-discord-red/40 text-red-200 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || uploadingAvatar || trimmed.length < 2}
            className="w-full py-2.5 rounded-lg font-semibold text-sm bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white transition"
          >
            {saving ? "Speichere..." : "Einstellungen speichern"}
          </button>
        </form>
      </div>
    </div>
  );
}
