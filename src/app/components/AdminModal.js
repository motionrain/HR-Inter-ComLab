"use client";

import { useState } from "react";
import {
  X,
  Shield,
  Users,
  Tags,
  Settings,
  Crown,
  Check,
  Ban,
  KeyRound,
  Trash2,
  UserPlus,
  Plus,
  UserX,
  Sparkles,
} from "lucide-react";
import Avatar from "./Avatar";
import ToggleSwitch from "./ToggleSwitch";

const ROLE_COLORS = [
  "#23a559",
  "#0ea5e9",
  "#a855f7",
  "#ec4899",
  "#f97316",
  "#eab308",
  "#ef4444",
  "#14b8a6",
];

export default function AdminModal({
  isOpen,
  currentUser,
  roles = [],
  allUsers = [],
  customEmojis = [],
  settings = {},
  onClose,
  onCreateRole,
  onDeleteRole,
  onCreateUser,
  onUpdateUserRoles,
  onSetUserStatus,
  onResetPassword,
  onDeleteUser,
  onKickUser,
  onDeleteCustomEmoji,
  onUpdateSettings,
}) {
  const [tab, setTab] = useState("users");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newUserRoles, setNewUserRoles] = useState([]);

  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleColor, setNewRoleColor] = useState(ROLE_COLORS[0]);

  if (!isOpen) return null;

  const isMasterAdmin = Boolean(currentUser?.isMasterAdmin);
  // Master-Admin can assign Admin role too; normal Admins only assign non-admin roles
  const assignableRoles = roles.filter(
    (r) => !r.isMaster && (isMasterAdmin || !r.isAdmin)
  );
  const pendingCount = allUsers.filter((u) => u.status === "pending").length;

  function showMsg(type, text) {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3500);
  }

  function canEditUser(target) {
    if (!target || target.id === currentUser?.userId) return false;
    if (target.isMasterAdmin) return false;
    if (isMasterAdmin) return true;
    return !target.isAdmin;
  }

  function handleAddUser(e) {
    e.preventDefault();
    onCreateUser(
      { username: newUsername.trim(), password: newPassword, roleIds: newUserRoles },
      (res) => {
        if (res?.error) showMsg("error", res.error);
        else {
          showMsg("ok", `Benutzer „${res.user.username}“ wurde angelegt.`);
          setNewUsername("");
          setNewPassword("");
          setNewUserRoles([]);
        }
      }
    );
  }

  function handleAddRole(e) {
    e.preventDefault();
    onCreateRole({ name: newRoleName.trim(), color: newRoleColor }, (res) => {
      if (res?.error) showMsg("error", res.error);
      else {
        showMsg("ok", `Rolle „${res.role.name}“ erstellt.`);
        setNewRoleName("");
      }
    });
  }

  function handleToggleUserRole(user, roleId) {
    const current = user.roleIds || [];
    const next = current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];
    onUpdateUserRoles(user.id, next, (res) => {
      if (res?.error) showMsg("error", res.error);
    });
  }

  function handleResetPw(user) {
    const pw = window.prompt(`Neues Passwort für „${user.username}“ eingeben (mind. 4 Zeichen):`);
    if (!pw) return;
    onResetPassword(user.id, pw, (res) => {
      if (res?.error) showMsg("error", res.error);
      else showMsg("ok", `Passwort für „${user.username}“ wurde geändert.`);
    });
  }

  function handleKick(user) {
    const reason = window.prompt(
      `Benutzer „${user.username}“ vom Server kicken?\nOptionaler Grund:`
    );
    if (reason === null) return;
    onKickUser(user.id, reason, (res) => {
      if (res?.error) showMsg("error", res.error);
      else showMsg("ok", `„${user.username}“ wurde gekickt.`);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-discord-divider bg-discord-darkest/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base">
                {isMasterAdmin ? "Master-Admin Verwaltung" : "Admin Verwaltung"}
              </h2>
              <p className="text-xs text-discord-muted">
                Benutzer, Admin-Rolle, Moderation, Emojis &amp; Sicherheit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-discord-divider shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg flex items-center gap-1.5 border-b-2 transition shrink-0 ${
              tab === "users"
                ? "border-discord-blurple text-white bg-discord-dark/60"
                : "border-transparent text-discord-muted hover:text-white"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Benutzer ({allUsers.length})</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-black text-[10px] font-bold">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab("roles")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg flex items-center gap-1.5 border-b-2 transition shrink-0 ${
              tab === "roles"
                ? "border-discord-blurple text-white bg-discord-dark/60"
                : "border-transparent text-discord-muted hover:text-white"
            }`}
          >
            <Tags className="w-4 h-4" />
            <span>Rollen ({roles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("emojis")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg flex items-center gap-1.5 border-b-2 transition shrink-0 ${
              tab === "emojis"
                ? "border-discord-blurple text-white bg-discord-dark/60"
                : "border-transparent text-discord-muted hover:text-white"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Emojis ({customEmojis.length})</span>
          </button>

          {isMasterAdmin && (
            <button
              type="button"
              onClick={() => setTab("settings")}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg flex items-center gap-1.5 border-b-2 transition shrink-0 ${
                tab === "settings"
                  ? "border-discord-blurple text-white bg-discord-dark/60"
                  : "border-transparent text-discord-muted hover:text-white"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Sicherheit</span>
            </button>
          )}
        </div>

        {/* Feedback Banner */}
        {feedback.text && (
          <div
            className={`mx-5 mt-3 px-3.5 py-2 rounded-lg text-xs border shrink-0 ${
              feedback.type === "error"
                ? "bg-discord-red/20 border-discord-red/40 text-red-200"
                : "bg-discord-green/20 border-discord-green/40 text-emerald-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* TAB 1: USERS */}
          {tab === "users" && (
            <>
              <form
                onSubmit={handleAddUser}
                className="p-4 rounded-xl bg-discord-darkest/70 border border-discord-divider space-y-3"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-discord-muted flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-discord-blurple" />
                  <span>Neuen Benutzer direkt anlegen</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Benutzername"
                    maxLength={32}
                    className="bg-discord-darker text-white px-3 py-2 rounded-lg border border-discord-divider text-sm outline-none focus:border-discord-blurple"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Start-Passwort (mind. 4 Z.)"
                    className="bg-discord-darker text-white px-3 py-2 rounded-lg border border-discord-divider text-sm outline-none focus:border-discord-blurple"
                  />
                  <button
                    type="submit"
                    disabled={!newUsername.trim() || newPassword.length < 4}
                    className="px-4 py-2 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white text-sm font-semibold transition"
                  >
                    Anlegen
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-discord-muted mr-1">Zusatz-Rollen:</span>
                  {assignableRoles
                    .filter((r) => r.id !== "mitglied")
                    .map((r) => {
                      const active = newUserRoles.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            setNewUserRoles((prev) =>
                              prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                            )
                          }
                          className={`px-2 py-0.5 rounded-md text-[11px] border flex items-center gap-1 transition ${
                            active
                              ? "bg-discord-blurple/30 border-discord-blurple text-white"
                              : "bg-discord-darker border-discord-divider text-discord-muted hover:text-white"
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: r.color }}
                          />
                          <span>{r.name}</span>
                        </button>
                      );
                    })}
                </div>
              </form>

              <div className="space-y-2.5">
                {allUsers.map((u) => {
                  const editable = canEditUser(u);
                  return (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-xl bg-discord-dark/70 border border-discord-divider flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar user={u} size="lg" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-white text-sm truncate">
                                {u.username}
                              </span>
                              {u.isMasterAdmin && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                  <Crown className="w-3 h-3" /> Master-Admin
                                </span>
                              )}
                              {!u.isMasterAdmin && u.isAdmin && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">
                                  <Shield className="w-3 h-3" /> Admin
                                </span>
                              )}
                              {u.status === "pending" && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                  Wartet auf Freigabe
                                </span>
                              )}
                              {u.status === "disabled" && (
                                <span className="px-1.5 py-0.5 rounded bg-discord-red/20 text-red-300 text-[10px] font-bold">
                                  Gesperrt
                                </span>
                              )}
                            </div>
                            {u.jobTitle && (
                              <div className="text-[11px] text-sky-400 truncate">{u.jobTitle}</div>
                            )}
                          </div>
                        </div>

                        {editable && (
                          <div className="flex items-center gap-1.5">
                            {u.status !== "active" ? (
                              <button
                                type="button"
                                onClick={() => onSetUserStatus(u.id, "active")}
                                className="px-2.5 py-1 rounded-lg bg-discord-green hover:brightness-110 text-white text-xs font-medium flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> Freigeben
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleKick(u)}
                                  title="Vom Server kicken"
                                  className="p-1.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-muted hover:text-orange-400 transition"
                                >
                                  <UserX className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSetUserStatus(u.id, "disabled")}
                                  title="Konto sperren"
                                  className="p-1.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-muted hover:text-amber-300 transition"
                                >
                                  <Ban className="w-4 h-4" />
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => handleResetPw(u)}
                              title="Passwort zurücksetzen"
                              className="p-1.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-muted hover:text-white transition"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Benutzer „${u.username}“ wirklich löschen?`)) {
                                  onDeleteUser(u.id);
                                }
                              }}
                              title="Benutzer löschen"
                              className="p-1.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-muted hover:text-discord-red transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {editable && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-discord-divider/50">
                          <span className="text-[11px] text-discord-muted mr-1">Rollen:</span>
                          {assignableRoles.map((r) => {
                            const hasRole = (u.roleIds || []).includes(r.id);
                            const locked = r.id === "mitglied";
                            return (
                              <button
                                key={r.id}
                                type="button"
                                disabled={locked}
                                onClick={() => handleToggleUserRole(u, r.id)}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border flex items-center gap-1.5 transition ${
                                  hasRole
                                    ? r.isAdmin
                                      ? "bg-red-500/25 border-red-400 text-white"
                                      : "bg-discord-blurple/25 border-discord-blurple text-white"
                                    : "bg-discord-darkest/60 border-discord-divider text-discord-muted hover:text-white"
                                } ${locked ? "opacity-70 cursor-default" : ""}`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: r.color }}
                                />
                                <span>{r.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 2: ROLES */}
          {tab === "roles" && (
            <>
              <form
                onSubmit={handleAddRole}
                className="p-4 rounded-xl bg-discord-darkest/70 border border-discord-divider space-y-3"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-discord-muted">
                  Neue Rolle erstellen (z. B. Werkstatt, Büro, Familie, Gäste)
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="Rollenname"
                    maxLength={28}
                    className="flex-1 bg-discord-darker text-white px-3 py-2 rounded-lg border border-discord-divider text-sm outline-none focus:border-discord-blurple"
                  />
                  <button
                    type="submit"
                    disabled={newRoleName.trim().length < 2}
                    className="px-4 py-2 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Plus className="w-4 h-4" /> Erstellen
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-discord-muted">Farbe:</span>
                  {ROLE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewRoleColor(c)}
                      className={`w-6 h-6 rounded-full transition ${
                        newRoleColor === c
                          ? "ring-2 ring-white ring-offset-2 ring-offset-discord-darkest scale-110"
                          : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </form>

              <div className="space-y-2">
                {roles.map((r) => {
                  const memberCount = allUsers.filter((u) => (u.roleIds || []).includes(r.id)).length;
                  return (
                    <div
                      key={r.id}
                      className="px-4 py-3 rounded-xl bg-discord-dark/70 border border-discord-divider flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: r.color }}
                        />
                        <div>
                          <div className="text-sm font-semibold text-white flex items-center gap-2">
                            <span>{r.name}</span>
                            {r.isSystem && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-discord-active text-discord-muted">
                                System
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-discord-muted">
                            {memberCount} Benutzer
                            {r.isAdmin && " · Kann kicken, stummschalten, verschieben & Channels verwalten"}
                          </div>
                        </div>
                      </div>
                      {!r.isSystem && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Rolle „${r.name}“ löschen?`)) {
                              onDeleteRole(r.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-discord-muted hover:text-discord-red hover:bg-discord-darker transition"
                          title="Rolle löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 3: CUSTOM EMOJIS */}
          {tab === "emojis" && (
            <div className="space-y-3">
              <div className="text-xs text-discord-muted">
                Eigene Emojis können direkt über das Smiley-Symbol im Chat hochgeladen werden. Hier kannst du alle hochgeladenen Server-Emojis verwalten.
              </div>
              {customEmojis.length === 0 ? (
                <div className="py-10 text-center text-sm text-discord-muted bg-discord-dark/50 rounded-xl border border-discord-divider">
                  Noch keine eigenen Emojis vorhanden.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {customEmojis.map((ce) => (
                    <div
                      key={ce.id}
                      className="px-3.5 py-2.5 rounded-xl bg-discord-dark/70 border border-discord-divider flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={ce.url}
                          alt={ce.shortcode}
                          className="w-9 h-9 object-contain rounded bg-discord-darkest p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-mono font-semibold text-white truncate">
                            :{ce.shortcode}:
                          </div>
                          <div className="text-[11px] text-discord-muted truncate">
                            von {ce.uploadedBy}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Emoji :${ce.shortcode}: löschen?`)) {
                            onDeleteCustomEmoji(ce.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-discord-muted hover:text-discord-red hover:bg-discord-darker transition"
                        title="Emoji löschen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SETTINGS (Master-Admin only) */}
          {tab === "settings" && isMasterAdmin && (
            <div className="space-y-3">
              {[
                {
                  key: "allowRegistration",
                  title: "Selbstregistrierung im WLAN erlauben",
                  desc: "Neue Geräte können nach dem QR-Scan selbst einen Benutzernamen und ein Passwort anlegen.",
                },
                {
                  key: "requireApproval",
                  title: "Neue Benutzer erst durch Admins freigeben",
                  desc: "Neu registrierte Konten landen im Wartestatus, bis sie im Admin-Panel freigeschaltet werden.",
                },
                {
                  key: "allowMembersCreatePublicChannels",
                  title: "Mitglieder dürfen öffentliche Channels erstellen",
                  desc: "Wenn deaktiviert, dürfen nur Master-Admin und Admins neue Text- und Sprach-Channels anlegen.",
                },
              ].map((item) => {
                const enabled = Boolean(settings[item.key]);
                return (
                  <div
                    key={item.key}
                    className="p-4 rounded-xl bg-discord-dark/70 border border-discord-divider flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{item.title}</div>
                      <div className="text-xs text-discord-muted mt-0.5">{item.desc}</div>
                    </div>
                    <ToggleSwitch
                      checked={enabled}
                      onChange={(val) => onUpdateSettings({ [item.key]: val })}
                      activeColor="bg-discord-green"
                      ariaLabel={item.title}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
