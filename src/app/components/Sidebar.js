"use client";

import { useState, useEffect } from "react";
import {
  Hash,
  Volume2,
  VolumeX,
  Lock,
  Plus,
  Trash2,
  QrCode,
  Settings,
  Shield,
  Crown,
  Wifi,
  WifiOff,
  Mic,
  MicOff,
  Headphones,
  HeadphoneOff,
  PhoneOff,
  Maximize2,
  LogOut,
  X,
  Check,
  Sparkles,
} from "lucide-react";
import Avatar, { PRESENCE_META } from "./Avatar";

const PRESENCE_KEYS = ["online", "away", "busy", "dnd", "invisible"];

export default function Sidebar({
  serverName,
  channels,
  activeChannelId,
  unreadCounts,
  onlineUsers,
  allUsers = [],
  userMap = {},
  roles = [],
  settings = {},
  currentUser,
  connected,
  soundEnabled,
  voiceState = {},
  voice,
  onSelectChannel,
  onOpenCreateChannel,
  onOpenEditChannel,
  onDeleteChannel,
  onOpenAdmin,
  onOpenShare,
  onOpenProfile,
  onOpenUserProfile,
  onOpenVoiceStage,
  onUpdatePresence,
  onToggleSound,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [quickCustomStatus, setQuickCustomStatus] = useState("");

  useEffect(() => {
    if (statusMenuOpen) {
      setQuickCustomStatus(currentUser?.customStatus || "");
      const close = () => setStatusMenuOpen(false);
      window.addEventListener("click", close);
      return () => window.removeEventListener("click", close);
    }
  }, [statusMenuOpen, currentUser?.customStatus]);

  const textChannels = channels.filter((c) => c.type !== "voice");
  const voiceChannels = channels.filter((c) => c.type === "voice");

  const isMasterAdmin = Boolean(currentUser?.isMasterAdmin);
  const isAdmin = Boolean(currentUser?.isAdmin || isMasterAdmin);
  const canCreateChannels = isAdmin || Boolean(settings?.allowMembersCreatePublicChannels);
  const pendingCount = isAdmin
    ? allUsers.filter((u) => u.status === "pending").length
    : 0;

  const activeVoiceChannel = voice.activeVoiceChannelId
    ? voiceChannels.find((c) => c.id === voice.activeVoiceChannelId)
    : null;

  const myPresence = PRESENCE_META[currentUser?.presence || "online"] || PRESENCE_META.online;

  function getRoleBadge(user) {
    if (user.isMasterAdmin) return { name: "Master-Admin", color: "#f0b232" };
    if (user.isAdmin) return { name: "Admin", color: "#ef4444" };
    const customRoleId = (user.roleIds || []).find(
      (id) => id !== "mitglied" && id !== "master-admin" && id !== "admin"
    );
    if (!customRoleId) return null;
    return roles.find((r) => r.id === customRoleId) || null;
  }

  function handleSaveQuickStatus(e) {
    e.preventDefault();
    onUpdatePresence({ customStatus: quickCustomStatus.trim() });
    setStatusMenuOpen(false);
  }

  const sidebarContent = (
    <div className="w-64 h-full bg-discord-darker flex flex-col border-r border-discord-darkest select-none relative">
      {/* Server Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-discord-darkest shadow-sm shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo.svg"
            alt="HR inter ComLab Logo"
            className="w-8 h-8 rounded-lg shrink-0 shadow-sm"
          />
          <div className="min-w-0">
            <h1 className="font-bold text-white text-sm truncate">{serverName}</h1>
            <div className="flex items-center gap-1 text-[10px] text-discord-muted">
              {connected ? (
                <>
                  <Wifi className="w-3 h-3 text-discord-green" />
                  <span className="text-discord-green">HTTPS · LAN Aktiv</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-discord-red" />
                  <span className="text-discord-red">Verbinde...</span>
                </>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="md:hidden p-1 text-discord-muted hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Action Buttons */}
      <div className="p-2.5 border-b border-discord-darkest/60 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onOpenShare();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-discord-blurple/15 hover:bg-discord-blurple/25 border border-discord-blurple/30 text-discord-text hover:text-white text-xs font-semibold transition"
        >
          <QrCode className="w-4 h-4 text-discord-blurple" />
          <span>QR-Code &amp; Netzwerk-Link</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              onOpenAdmin();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between py-2 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 hover:text-white text-xs font-semibold transition"
          >
            <span className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-400" />
              <span>{isMasterAdmin ? "Master-Admin Panel" : "Admin Panel"}</span>
            </span>
            {pendingCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-black text-[10px] font-extrabold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Scrollable Channels & Online Users */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        {/* TEXT CHANNELS */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-discord-muted">
              Text-Channels
            </span>
            {canCreateChannels && (
              <button
                type="button"
                onClick={() => onOpenCreateChannel("text")}
                title="Neuen Text-Channel erstellen"
                className="p-0.5 rounded text-discord-muted hover:text-white hover:bg-discord-hover transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-0.5">
            {textChannels.map((ch) => {
              const isActive = ch.id === activeChannelId;
              const unread = unreadCounts[ch.id] || 0;
              return (
                <div
                  key={ch.id}
                  onClick={() => {
                    onSelectChannel(ch.id);
                    onCloseMobile();
                  }}
                  style={
                    ch.color
                      ? { borderLeft: `3px solid ${ch.color}` }
                      : { borderLeft: "3px solid transparent" }
                  }
                  className={`group flex items-center justify-between pl-2 pr-2 py-1.5 rounded-r-md rounded-l-[2px] cursor-pointer transition ${
                    isActive
                      ? "bg-discord-active text-white font-semibold"
                      : unread > 0
                      ? "text-white font-semibold hover:bg-discord-hover"
                      : "text-discord-muted hover:text-discord-text hover:bg-discord-hover"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {ch.isPrivate ? (
                      <Lock
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: ch.color || "#fbbf24" }}
                      />
                    ) : (
                      <Hash
                        className="w-4 h-4 shrink-0 opacity-85"
                        style={ch.color ? { color: ch.color } : undefined}
                      />
                    )}
                    <span
                      className="text-sm truncate"
                      style={ch.color ? { color: ch.color } : undefined}
                    >
                      {ch.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {unread > 0 && !isActive && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-discord-red text-white text-[10px] font-bold flex items-center justify-center">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          title="Channel, Farbe & Rechte bearbeiten"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEditChannel(ch);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded text-discord-muted hover:text-white transition"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                        {ch.id !== "allgemein" && (
                          <button
                            type="button"
                            title="Channel löschen"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteChannel(ch);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded text-discord-muted hover:text-discord-red transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* VOICE CHANNELS */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-discord-muted">
              Sprach-Channels
            </span>
            {canCreateChannels && (
              <button
                type="button"
                onClick={() => onOpenCreateChannel("voice")}
                title="Neuen Sprach-Channel erstellen"
                className="p-0.5 rounded text-discord-muted hover:text-white hover:bg-discord-hover transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-1">
            {voiceChannels.map((vch) => {
              const isJoined = voice.activeVoiceChannelId === vch.id;
              const peers = voiceState[vch.id] || [];
              return (
                <div key={vch.id}>
                  <div
                    onClick={() => {
                      if (isJoined) {
                        onOpenVoiceStage();
                      } else {
                        voice.joinVoiceChannel(vch.id);
                      }
                    }}
                    style={
                      vch.color
                        ? { borderLeft: `3px solid ${vch.color}` }
                        : { borderLeft: "3px solid transparent" }
                    }
                    className={`group flex items-center justify-between pl-2 pr-2 py-1.5 rounded-r-md rounded-l-[2px] cursor-pointer transition ${
                      isJoined
                        ? "bg-discord-green/20 text-white font-semibold"
                        : "text-discord-muted hover:text-discord-text hover:bg-discord-hover"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Volume2
                        className={`w-4 h-4 shrink-0 ${
                          isJoined && !vch.color ? "text-discord-green" : "opacity-85"
                        }`}
                        style={vch.color ? { color: vch.color } : undefined}
                      />
                      {vch.isPrivate && (
                        <Lock
                          className="w-3 h-3 shrink-0 -ml-1"
                          style={{ color: vch.color || "#fbbf24" }}
                        />
                      )}
                      <span
                        className="text-sm truncate"
                        style={vch.color ? { color: vch.color } : undefined}
                      >
                        {vch.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {peers.length > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-discord-darkest/80 text-discord-muted mr-0.5">
                          {peers.length}
                        </span>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            title="Sprach-Channel, Farbe & Rechte bearbeiten"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEditChannel(vch);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded text-discord-muted hover:text-white transition"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Sprach-Channel löschen"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteChannel(vch);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded text-discord-muted hover:text-discord-red transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Active Voice Participants (Click to open UserProfile + Moderation!) */}
                  {peers.length > 0 && (
                    <div className="ml-5 mt-1 space-y-1 border-l border-discord-divider/60 pl-2.5">
                      {peers.map((p) => {
                        const fullU = userMap[p.userId];
                        return (
                          <div
                            key={p.socketId}
                            onClick={() => onOpenUserProfile?.(p.userId)}
                            title="Profil & Moderation öffnen"
                            className="flex items-center justify-between gap-2 py-0.5 px-1 text-xs rounded hover:bg-discord-hover/70 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar
                                username={p.username}
                                color={p.color}
                                avatarUrl={fullU?.avatarUrl ?? p.avatarUrl}
                                size="xs"
                                speaking={p.speaking}
                              />
                              <span
                                className={`truncate ${
                                  p.speaking ? "text-white font-semibold" : "text-discord-text"
                                }`}
                              >
                                {p.username}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {p.serverMuted ? (
                                <MicOff
                                  title="Server-Stumm (Admin)"
                                  className="w-3.5 h-3.5 text-red-400"
                                />
                              ) : p.deafened ? (
                                <HeadphoneOff className="w-3 h-3 text-discord-red" />
                              ) : p.muted ? (
                                <MicOff className="w-3 h-3 text-discord-red" />
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ONLINE USERS */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-discord-muted">
              Online — {onlineUsers.length}
            </span>
          </div>
          <div className="space-y-1">
            {onlineUsers.map((u) => {
              const badge = getRoleBadge(u);
              const subline = u.customStatus || u.jobTitle || badge?.name || "";
              const subColor = !u.customStatus && !u.jobTitle && badge ? badge.color : undefined;
              return (
                <button
                  key={u.userId}
                  type="button"
                  onClick={() => onOpenUserProfile?.(u.userId)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-discord-hover/70 text-left transition"
                >
                  <Avatar
                    user={u}
                    size="sm"
                    showPresence
                    presence={u.presence || "online"}
                    borderColor="border-discord-darker"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-sm text-discord-text truncate">
                      {u.isMasterAdmin ? (
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : u.isAdmin ? (
                        <Shield className="w-3.5 h-3.5 text-red-400 shrink-0" />
                      ) : null}
                      <span className="truncate font-medium">{u.username}</span>
                      {currentUser?.userId === u.userId && (
                        <span className="text-[10px] text-discord-muted">(Du)</span>
                      )}
                    </div>
                    {subline && (
                      <div
                        className="text-[10px] leading-tight truncate text-discord-muted"
                        style={subColor ? { color: subColor, fontWeight: 600 } : undefined}
                      >
                        {subline}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* VOICE CONTROL DOCK */}
      {activeVoiceChannel && (
        <div className="px-3 py-2.5 bg-[#232428] border-t border-discord-divider/70 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <button
              type="button"
              onClick={onOpenVoiceStage}
              className="min-w-0 text-left group"
              title="Voice-Übersicht öffnen"
            >
              <div className="text-xs font-bold text-discord-green flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-discord-green animate-pulse" />
                <span>
                  {voice.serverMuted
                    ? "Server-Stumm"
                    : voice.listenOnly
                    ? "Nur Zuhören"
                    : "Sprache verbunden"}
                </span>
              </div>
              <div
                className="text-[11px] text-discord-muted group-hover:text-white truncate transition"
                style={activeVoiceChannel.color ? { color: activeVoiceChannel.color } : undefined}
              >
                🔊 {activeVoiceChannel.name}
              </div>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenVoiceStage}
                title="Voice-Übersicht & Lautstärke"
                className="p-1.5 rounded-md text-discord-muted hover:text-white hover:bg-discord-hover transition"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={voice.leaveVoiceChannel}
                title="Sprachkanal verlassen"
                className="p-1.5 rounded-md text-discord-red hover:bg-discord-red/20 transition"
              >
                <PhoneOff className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={voice.toggleMute}
              disabled={voice.listenOnly || voice.serverMuted}
              className={`py-1.5 px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition disabled:opacity-40 ${
                voice.muted || voice.serverMuted
                  ? "bg-discord-red/20 text-red-300"
                  : "bg-discord-darker hover:bg-discord-hover text-discord-text"
              }`}
            >
              {voice.muted || voice.serverMuted ? (
                <MicOff className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
              <span>{voice.serverMuted ? "Gesperrt" : voice.muted ? "Stumm" : "Mikro"}</span>
            </button>
            <button
              type="button"
              onClick={voice.toggleDeafen}
              className={`py-1.5 px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                voice.deafened
                  ? "bg-discord-red/20 text-red-300"
                  : "bg-discord-darker hover:bg-discord-hover text-discord-text"
              }`}
            >
              {voice.deafened ? (
                <HeadphoneOff className="w-3.5 h-3.5" />
              ) : (
                <Headphones className="w-3.5 h-3.5" />
              )}
              <span>{voice.deafened ? "Taub" : "Audio"}</span>
            </button>
          </div>
        </div>
      )}

      {/* QUICK STATUS POPOVER (Discord-style above User Dock) */}
      {statusMenuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-16 left-2 right-2 z-50 bg-discord-darkest border border-discord-divider rounded-xl shadow-2xl p-2.5 space-y-2"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-discord-muted px-1">
            Status wechseln
          </div>
          <div className="space-y-0.5">
            {PRESENCE_KEYS.map((key) => {
              const meta = PRESENCE_META[key];
              const active = (currentUser?.presence || "online") === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onUpdatePresence({ presence: key });
                    setStatusMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition ${
                    active
                      ? "bg-discord-blurple/25 text-white font-semibold"
                      : "text-discord-text hover:bg-discord-hover"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                    <span>{meta.label}</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-discord-blurple" />}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSaveQuickStatus} className="pt-2 border-t border-discord-divider space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-discord-muted px-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Eigener Status</span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={quickCustomStatus}
                onChange={(e) => setQuickCustomStatus(e.target.value)}
                placeholder="z.B. Im Meeting..."
                maxLength={80}
                className="flex-1 bg-discord-darker text-white text-xs px-2.5 py-1.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover text-white text-xs font-semibold shrink-0"
              >
                OK
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BOTTOM USER PANEL */}
      <div className="h-14 px-2.5 bg-discord-darkest flex items-center justify-between gap-1.5 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setStatusMenuOpen((prev) => !prev);
          }}
          className="flex items-center gap-2 min-w-0 flex-1 p-1 rounded-md hover:bg-discord-hover transition text-left"
          title="Status ändern"
        >
          <Avatar
            user={currentUser}
            size="md"
            showPresence
            presence={currentUser?.presence || "online"}
            borderColor="border-discord-darkest"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate flex items-center gap-1">
              {isMasterAdmin ? (
                <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : isAdmin ? (
                <Shield className="w-3.5 h-3.5 text-red-400 shrink-0" />
              ) : null}
              <span className="truncate">{currentUser?.username || "Gast"}</span>
            </div>
            <div className={`text-[10px] leading-tight truncate ${myPresence.textClass}`}>
              {currentUser?.customStatus || myPresence.label}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? "Benachrichtigungston aus" : "Benachrichtigungston an"}
            className="p-1.5 rounded-md text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-discord-red" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            title="Benutzer-Einstellungen (Profilbild, Position, Tagesspruch)"
            className="p-1.5 rounded-md text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="Abmelden"
            className="p-1.5 rounded-md text-discord-muted hover:text-discord-red hover:bg-discord-hover transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block h-full shrink-0">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="relative z-10 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
        </div>
      )}
    </>
  );
}
