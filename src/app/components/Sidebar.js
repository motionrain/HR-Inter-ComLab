"use client";

import {
  Hash,
  Plus,
  Trash2,
  QrCode,
  Settings,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";

export default function Sidebar({
  serverName,
  channels,
  activeChannelId,
  unreadCounts,
  onlineUsers,
  currentUser,
  connected,
  soundEnabled,
  onSelectChannel,
  onOpenCreateChannel,
  onDeleteChannel,
  onOpenShare,
  onOpenProfile,
  onToggleSound,
  mobileOpen,
  onCloseMobile,
}) {
  const sidebarContent = (
    <div className="w-64 h-full bg-discord-darker flex flex-col border-r border-discord-darkest select-none">
      {/* Server Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-discord-darkest shadow-sm shrink-0">
        <div className="flex items-center gap-2 min-w-0">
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
                  <span className="text-discord-green">LAN Verbunden</span>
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

      {/* Quick Share LAN Button */}
      <div className="p-2.5 border-b border-discord-darkest/60">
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
      </div>

      {/* Scrollable Channels & Users */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        {/* Text Channels */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-discord-muted">
              Text-Channels
            </span>
            <button
              type="button"
              onClick={onOpenCreateChannel}
              title="Neuen Channel erstellen"
              className="p-0.5 rounded text-discord-muted hover:text-white hover:bg-discord-hover transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-0.5">
            {channels.map((ch) => {
              const isActive = ch.id === activeChannelId;
              const unread = unreadCounts[ch.id] || 0;
              return (
                <div
                  key={ch.id}
                  onClick={() => {
                    onSelectChannel(ch.id);
                    onCloseMobile();
                  }}
                  className={`group flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer transition ${
                    isActive
                      ? "bg-discord-active text-white font-medium"
                      : unread > 0
                      ? "text-white font-semibold hover:bg-discord-hover"
                      : "text-discord-muted hover:text-discord-text hover:bg-discord-hover"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Hash className="w-4 h-4 shrink-0 opacity-70" />
                    <span className="text-sm truncate">{ch.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {unread > 0 && !isActive && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-discord-red text-white text-[10px] font-bold flex items-center justify-center">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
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
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Online Users */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-discord-muted">
              Online — {onlineUsers.length}
            </span>
          </div>
          <div className="space-y-1">
            {onlineUsers.map((u) => (
              <div
                key={u.userId}
                className="flex items-center gap-2.5 px-2 py-1 rounded-md hover:bg-discord-hover/60"
              >
                <div className="relative shrink-0">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                    style={{ backgroundColor: u.color || "#5865f2" }}
                  >
                    {(u.username || "?").slice(0, 2).toUpperCase()}
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-discord-green border-2 border-discord-darker absolute -bottom-0.5 -right-0.5" />
                </div>
                <span className="text-sm text-discord-text truncate">
                  {u.username}
                  {currentUser?.userId === u.userId && (
                    <span className="text-[11px] text-discord-muted ml-1">(Du)</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom User Panel */}
      <div className="h-14 px-2.5 bg-discord-darkest flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-2.5 min-w-0 flex-1 p-1 rounded-md hover:bg-discord-hover transition text-left"
          title="Profil bearbeiten"
        >
          <div className="relative shrink-0">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ backgroundColor: currentUser?.color || "#5865f2" }}
            >
              {(currentUser?.username || "?").slice(0, 2).toUpperCase()}
            </div>
            <span className="w-2.5 h-2.5 rounded-full bg-discord-green border-2 border-discord-darkest absolute -bottom-0.5 -right-0.5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {currentUser?.username || "Gast"}
            </div>
            <div className="text-[11px] text-discord-muted leading-tight">Online</div>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? "Benachrichtigungston aus" : "Benachrichtigungston an"}
            className="p-2 rounded-md text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-discord-red" />}
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            title="Name & Farbe ändern"
            className="p-2 rounded-md text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:block h-full shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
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
