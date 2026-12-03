"use client";

import { useState, useEffect } from "react";
import {
  X,
  Crown,
  Shield,
  Briefcase,
  Quote,
  FileText,
  Mic,
  MicOff,
  PhoneOff,
  ArrowRightLeft,
  UserX,
  Sparkles,
  Volume2,
} from "lucide-react";
import Avatar, { PRESENCE_META } from "./Avatar";

export default function UserProfileModal({
  isOpen,
  targetUser,
  currentUser,
  roles = [],
  voiceChannels = [],
  voiceState = {},
  isOnline = false,
  onModVoiceMute,
  onModVoiceMove,
  onModVoiceDisconnect,
  onModKick,
  onClose,
}) {
  const [moveDestId, setMoveDestId] = useState("");
  const [busyMsg, setBusyMsg] = useState("");

  // Find if targetUser is currently inside any voice channel
  let targetVoiceChannelId = null;
  let targetVoiceEntry = null;
  if (targetUser) {
    for (const [vChId, peers] of Object.entries(voiceState || {})) {
      const found = (peers || []).find((p) => p.userId === targetUser.userId);
      if (found) {
        targetVoiceChannelId = vChId;
        targetVoiceEntry = found;
        break;
      }
    }
  }

  const otherVoiceChannels = voiceChannels.filter((c) => c.id !== targetVoiceChannelId);

  useEffect(() => {
    if (isOpen) {
      setBusyMsg("");
      setMoveDestId(otherVoiceChannels[0]?.id || "");
    }
  }, [isOpen, targetUser?.userId, targetVoiceChannelId]);

  if (!isOpen || !targetUser) return null;

  const isSelf = currentUser?.userId === targetUser.userId;
  const canMod =
    !isSelf &&
    !targetUser.isMasterAdmin &&
    (Boolean(currentUser?.isMasterAdmin) ||
      (Boolean(currentUser?.isAdmin) && !targetUser.isAdmin));

  const userRoles = roles.filter((r) => (targetUser.roleIds || []).includes(r.id));
  const presKey = isOnline ? targetUser.presence || "online" : "invisible";
  const pres = isOnline
    ? PRESENCE_META[presKey] || PRESENCE_META.online
    : { label: "Offline", dotClass: "bg-zinc-500", textClass: "text-zinc-400" };

  const currentVoiceChannel = targetVoiceChannelId
    ? voiceChannels.find((c) => c.id === targetVoiceChannelId)
    : null;

  function handleKick() {
    const reason = window.prompt(
      `Benutzer „${targetUser.username}“ wirklich vom Server kicken?\nOptionaler Grund:`
    );
    if (reason === null) return;
    onModKick(targetUser.userId, reason, (res) => {
      if (res?.error) setBusyMsg(res.error);
      else onClose();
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
        {/* Top Accent Banner */}
        <div
          className="h-20 relative"
          style={{
            background: `linear-gradient(135deg, ${targetUser.color || "#5865f2"}cc, #1e1f22)`,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-black/40 text-white/80 hover:text-white hover:bg-black/60 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar overlapping banner */}
        <div className="px-5 pb-5">
          <div className="-mt-10 mb-3 flex items-end justify-between">
            <div className="rounded-full p-1 bg-discord-darker inline-block">
              <Avatar
                user={targetUser}
                size="xl"
                showPresence
                presence={presKey}
                borderColor="border-discord-darker"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium pb-1">
              <span className={`w-2.5 h-2.5 rounded-full ${pres.dotClass}`} />
              <span className={pres.textClass}>{pres.label}</span>
            </div>
          </div>

          {/* Name, Job Title & Badges */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-white">{targetUser.username}</h3>
              {targetUser.isMasterAdmin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                  <Crown className="w-3 h-3" /> Master-Admin
                </span>
              )}
              {!targetUser.isMasterAdmin && targetUser.isAdmin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">
                  <Shield className="w-3 h-3" /> Admin
                </span>
              )}
            </div>

            {targetUser.jobTitle && (
              <div className="flex items-center gap-1.5 text-xs text-sky-400 font-medium">
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                <span>{targetUser.jobTitle}</span>
              </div>
            )}

            {targetUser.customStatus && (
              <div className="flex items-center gap-1.5 text-xs text-discord-text pt-0.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{targetUser.customStatus}</span>
              </div>
            )}
          </div>

          {/* Info Cards */}
          <div className="mt-4 space-y-2.5">
            {targetUser.dailyQuote && (
              <div className="p-3 rounded-xl bg-discord-darkest/75 border border-discord-divider/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-discord-muted mb-1 flex items-center gap-1">
                  <Quote className="w-3 h-3 text-amber-400" />
                  <span>Tagesspruch</span>
                </div>
                <p className="text-xs text-white italic leading-relaxed">
                  „{targetUser.dailyQuote}“
                </p>
              </div>
            )}

            {targetUser.bio && (
              <div className="p-3 rounded-xl bg-discord-darkest/75 border border-discord-divider/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-discord-muted mb-1 flex items-center gap-1">
                  <FileText className="w-3 h-3" />
                  <span>Über mich</span>
                </div>
                <p className="text-xs text-discord-text whitespace-pre-wrap leading-relaxed">
                  {targetUser.bio}
                </p>
              </div>
            )}

            {/* Roles */}
            {userRoles.length > 0 && (
              <div className="pt-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                  Rollen
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {userRoles.map((r) => (
                    <span
                      key={r.id}
                      className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-discord-darkest border border-discord-divider flex items-center gap-1.5"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="text-discord-text">{r.name}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Discord Moderation Controls */}
          {canMod && (
            <div className="mt-4 pt-4 border-t border-discord-divider space-y-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>Moderation (Admin)</span>
              </div>

              {currentVoiceChannel && targetVoiceEntry && (
                <div className="p-3 rounded-xl bg-discord-darkest/80 border border-discord-divider space-y-2.5">
                  <div className="text-[11px] text-discord-green flex items-center gap-1.5 font-medium">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Aktuell im Sprach-Channel: {currentVoiceChannel.name}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onModVoiceMute(
                          targetUser.userId,
                          !targetVoiceEntry.serverMuted,
                          (res) => {
                            if (res?.error) setBusyMsg(res.error);
                          }
                        )
                      }
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                        targetVoiceEntry.serverMuted
                          ? "bg-discord-green/20 hover:bg-discord-green/30 text-emerald-300 border border-discord-green/40"
                          : "bg-discord-red/20 hover:bg-discord-red/30 text-red-200 border border-discord-red/40"
                      }`}
                    >
                      {targetVoiceEntry.serverMuted ? (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span>Stumm aufheben</span>
                        </>
                      ) : (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Stummschalten</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onModVoiceDisconnect(targetUser.userId, (res) => {
                          if (res?.error) setBusyMsg(res.error);
                        })
                      }
                      className="py-2 px-2.5 rounded-lg text-xs font-semibold bg-discord-darker hover:bg-discord-active text-discord-text hover:text-white border border-discord-divider flex items-center justify-center gap-1.5 transition"
                    >
                      <PhoneOff className="w-3.5 h-3.5 text-discord-red" />
                      <span>Aus Voice trennen</span>
                    </button>
                  </div>

                  {otherVoiceChannels.length > 0 && (
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={moveDestId}
                        onChange={(e) => setMoveDestId(e.target.value)}
                        className="flex-1 bg-discord-darker text-white text-xs px-2.5 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple"
                      >
                        {otherVoiceChannels.map((vc) => (
                          <option key={vc.id} value={vc.id}>
                            🔊 {vc.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!moveDestId}
                        onClick={() =>
                          onModVoiceMove(targetUser.userId, moveDestId, (res) => {
                            if (res?.error) setBusyMsg(res.error);
                          })
                        }
                        className="px-3 py-2 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Verschieben</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleKick}
                className="w-full py-2 px-3 rounded-lg bg-discord-red/20 hover:bg-discord-red text-red-200 hover:text-white border border-discord-red/40 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <UserX className="w-4 h-4" />
                <span>{targetUser.username} vom Server kicken</span>
              </button>

              {busyMsg && (
                <div className="p-2 rounded-lg bg-discord-red/20 border border-discord-red/40 text-red-200 text-xs">
                  {busyMsg}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
