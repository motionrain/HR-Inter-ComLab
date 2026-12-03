"use client";

import { useState, useEffect } from "react";
import { Hash, Volume2, Lock, Globe, X, ShieldCheck, Users, Palette } from "lucide-react";
import ToggleSwitch from "./ToggleSwitch";

const PRIORITY_COLORS = [
  { label: "Standard", value: null, swatch: "#949ba4" },
  { label: "Kritisch", value: "#ef4444", swatch: "#ef4444" },
  { label: "Wichtig", value: "#f97316", swatch: "#f97316" },
  { label: "Hinweis", value: "#eab308", swatch: "#eab308" },
  { label: "Aktiv", value: "#22c55e", swatch: "#22c55e" },
  { label: "Technik", value: "#38bdf8", swatch: "#38bdf8" },
  { label: "Spezial", value: "#a855f7", swatch: "#a855f7" },
  { label: "Highlight", value: "#ec4899", swatch: "#ec4899" },
];

export default function ChannelModal({
  isOpen,
  mode = "create",
  initialType = "text",
  channelToEdit = null,
  roles = [],
  allUsers = [],
  isAdmin = false,
  onClose,
  onSave,
}) {
  const [type, setType] = useState(initialType);
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [color, setColor] = useState(null);
  const [isPrivate, setIsPrivate] = useState(false);
  const [allowedRoleIds, setAllowedRoleIds] = useState([]);
  const [allowedUserIds, setAllowedUserIds] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    if (mode === "edit" && channelToEdit) {
      setType(channelToEdit.type || "text");
      setName(channelToEdit.name || "");
      setTopic(channelToEdit.topic || "");
      setColor(channelToEdit.color || null);
      setIsPrivate(Boolean(channelToEdit.isPrivate));
      setAllowedRoleIds(channelToEdit.allowedRoleIds || []);
      setAllowedUserIds(channelToEdit.allowedUserIds || []);
    } else {
      setType(initialType || "text");
      setName("");
      setTopic("");
      setColor(null);
      setIsPrivate(false);
      setAllowedRoleIds([]);
      setAllowedUserIds([]);
    }
  }, [isOpen, mode, channelToEdit, initialType]);

  if (!isOpen) return null;

  const isDefaultAllgemein = mode === "edit" && channelToEdit?.id === "allgemein";
  const selectableRoles = roles.filter((r) => !r.isMaster && !r.isAdmin);
  const selectableUsers = allUsers.filter(
    (u) => !u.isMasterAdmin && !u.isAdmin && u.status === "active"
  );

  const previewName =
    type === "voice"
      ? name.trim().replace(/\s+/g, " ")
      : name
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9äöüß\-_]/gi, "");

  function toggleRole(roleId) {
    setAllowedRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    );
  }

  function toggleUser(userId) {
    setAllowedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!previewName) {
      setError("Bitte gib einen Channel-Namen ein.");
      return;
    }
    setSubmitting(true);
    setError("");

    const payload =
      mode === "edit"
        ? {
            channelId: channelToEdit.id,
            name: previewName,
            topic: topic.trim(),
            color,
            isPrivate: isDefaultAllgemein ? false : isPrivate,
            allowedRoleIds: isPrivate ? allowedRoleIds : [],
            allowedUserIds: isPrivate ? allowedUserIds : [],
          }
        : {
            type,
            name: previewName,
            topic: topic.trim(),
            color,
            isPrivate: isAdmin ? isPrivate : false,
            allowedRoleIds: isAdmin && isPrivate ? allowedRoleIds : [],
            allowedUserIds: isAdmin && isPrivate ? allowedUserIds : [],
          };

    onSave(payload, (res) => {
      setSubmitting(false);
      if (res?.error) {
        setError(res.error);
      } else {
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
        className="w-full max-w-lg bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-discord-divider shrink-0">
          <h2 className="font-bold text-white text-lg">
            {mode === "edit" ? "Channel bearbeiten" : "Neuen Channel erstellen"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {mode === "create" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-2">
                Channel-Typ
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setType("text")}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 ${
                    type === "text"
                      ? "bg-discord-blurple/20 border-discord-blurple text-white"
                      : "bg-discord-darkest/70 border-discord-divider text-discord-muted hover:text-white"
                  }`}
                >
                  <Hash className="w-5 h-5 shrink-0 mt-0.5 text-discord-blurple" />
                  <div>
                    <div className="font-semibold text-sm">Text-Channel</div>
                    <div className="text-[11px] opacity-80">Nachrichten, Bilder &amp; Emojis</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setType("voice")}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 ${
                    type === "voice"
                      ? "bg-discord-green/20 border-discord-green text-white"
                      : "bg-discord-darkest/70 border-discord-divider text-discord-muted hover:text-white"
                  }`}
                >
                  <Volume2 className="w-5 h-5 shrink-0 mt-0.5 text-discord-green" />
                  <div>
                    <div className="font-semibold text-sm">Sprach-Channel</div>
                    <div className="text-[11px] opacity-80">Lokaler LAN-Voice-Chat</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
              Channel-Name
            </label>
            <div className="relative">
              {type === "voice" ? (
                <Volume2
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: color || "#949ba4" }}
                />
              ) : (
                <Hash
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: color || "#949ba4" }}
                />
              )}
              <input
                type="text"
                value={name}
                disabled={isDefaultAllgemein}
                onChange={(e) => setName(e.target.value)}
                placeholder={type === "voice" ? "z.B. Werkstatt-Funk" : "z.B. werkstatt, projekte"}
                maxLength={32}
                autoFocus={!isDefaultAllgemein}
                style={color ? { color } : undefined}
                className="w-full bg-discord-darkest text-white font-medium pl-9 pr-3 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm disabled:opacity-60"
              />
            </div>
          </div>

          {/* Priority Color Picker */}
          <div className="p-3.5 rounded-xl bg-discord-darkest/70 border border-discord-divider space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-discord-muted">
                <Palette className="w-3.5 h-3.5 text-discord-blurple" />
                <span>Prioritäts-Farbe für Channel-Namen</span>
              </div>
              {previewName && (
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded bg-discord-darker border border-discord-divider/80 truncate max-w-[170px]"
                  style={{ color: color || "#dbdee1" }}
                >
                  {type === "voice" ? "🔊 " : "#"}
                  {previewName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PRIORITY_COLORS.map((item) => {
                const selected = color === item.value;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setColor(item.value)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition ${
                      selected
                        ? "bg-discord-active border-white/70 text-white"
                        : "bg-discord-darker border-discord-divider text-discord-muted hover:text-white"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {/* Free custom color input */}
              <label
                title="Eigene Farbe wählen"
                className="px-2 py-1 rounded-lg text-[11px] font-medium border border-discord-divider bg-discord-darker text-discord-muted hover:text-white flex items-center gap-1.5 cursor-pointer transition"
              >
                <input
                  type="color"
                  value={color || "#5865f2"}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-4 h-4 bg-transparent border-0 p-0 cursor-pointer rounded"
                />
                <span>Frei</span>
              </label>
            </div>
          </div>

          {/* Topic */}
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

          {/* Privacy & Permissions */}
          {isAdmin && !isDefaultAllgemein && (
            <div className="p-3.5 rounded-xl bg-discord-darkest/70 border border-discord-divider space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isPrivate ? (
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Globe className="w-4 h-4 text-discord-green shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Privater Channel</div>
                    <div className="text-[11px] text-discord-muted">
                      Nur ausgewählte Rollen oder Benutzer sehen diesen Channel
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  checked={isPrivate}
                  onChange={setIsPrivate}
                  activeColor="bg-discord-blurple"
                  ariaLabel="Privater Channel"
                />
              </div>

              {isPrivate && (
                <div className="pt-2.5 border-t border-discord-divider/60 space-y-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Master-Admin &amp; Admins haben immer automatisch Zugriff.</span>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                      Erlaubte Rollen
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectableRoles.map((role) => {
                        const checked = allowedRoleIds.includes(role.id);
                        return (
                          <button
                            key={role.id}
                            type="button"
                            onClick={() => toggleRole(role.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition ${
                              checked
                                ? "bg-discord-blurple/25 border-discord-blurple text-white"
                                : "bg-discord-darker border-discord-divider text-discord-muted hover:text-white"
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: role.color }}
                            />
                            <span>{role.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectableUsers.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-discord-muted mb-1.5 flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        <span>Zusätzlich einzelne Benutzer freischalten</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {selectableUsers.map((u) => {
                          const checked = allowedUserIds.includes(u.id);
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => toggleUser(u.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs border flex items-center gap-1.5 transition ${
                                checked
                                  ? "bg-discord-green/25 border-discord-green text-white"
                                  : "bg-discord-darker border-discord-divider text-discord-muted hover:text-white"
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: u.color }}
                              />
                              <span>{u.username}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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
              disabled={submitting || !previewName}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-50 text-white transition"
            >
              {submitting ? "Speichere..." : mode === "edit" ? "Speichern" : "Channel erstellen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
