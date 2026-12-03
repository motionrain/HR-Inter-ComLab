"use client";

import {
  X,
  Volume2,
  Mic,
  MicOff,
  Headphones,
  HeadphoneOff,
  PhoneOff,
  Lock,
  Radio,
  ArrowRightLeft,
} from "lucide-react";
import Avatar from "./Avatar";

export default function VoiceStageModal({
  isOpen,
  channel,
  voiceChannels = [],
  participants = [],
  currentUser,
  userMap = {},
  muted,
  serverMuted,
  deafened,
  listenOnly,
  voiceError,
  audioDevices = [],
  selectedMicId,
  peerVolumes = {},
  onToggleMute,
  onToggleDeafen,
  onLeave,
  onSwitchMic,
  onChangePeerVolume,
  onModVoiceMute,
  onModVoiceMove,
  onModVoiceDisconnect,
  onOpenUserProfile,
  onClose,
}) {
  if (!isOpen || !channel) return null;

  const otherVoiceChannels = voiceChannels.filter((vc) => vc.id !== channel.id);

  function canModParticipant(p) {
    if (!currentUser || p.userId === currentUser.userId) return false;
    const fullTarget = userMap[p.userId];
    if (fullTarget?.isMasterAdmin) return false;
    if (currentUser.isMasterAdmin) return true;
    if (currentUser.isAdmin && !fullTarget?.isAdmin) return true;
    return false;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-discord-divider bg-discord-darkest/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-discord-green/20 text-discord-green flex items-center justify-center shrink-0">
              <Volume2 className="w-5 h-5" style={channel.color ? { color: channel.color } : undefined} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {channel.isPrivate && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                <h2
                  className="font-bold text-white text-base truncate"
                  style={channel.color ? { color: channel.color } : undefined}
                >
                  {channel.name}
                </h2>
              </div>
              <p className="text-xs text-discord-green flex items-center gap-1.5">
                <Radio className="w-3 h-3 animate-pulse" />
                <span>Lokaler LAN-Sprachkanal (WebRTC Peer-to-Peer)</span>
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

        {(voiceError || serverMuted) && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs">
            {serverMuted
              ? "Du bist aktuell von einem Admin serverseitig stummgeschaltet."
              : voiceError}
          </div>
        )}

        {/* Participants Grid */}
        <div className="p-5 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {participants.map((p) => {
              const isMe = p.userId === currentUser?.userId;
              const vol = peerVolumes[p.socketId] ?? 1;
              const modAllowed = canModParticipant(p);
              const fullUser = userMap[p.userId];
              return (
                <div
                  key={p.socketId}
                  className={`p-4 rounded-xl bg-discord-dark border transition flex flex-col items-center gap-3 ${
                    p.speaking
                      ? "border-discord-green shadow-[0_0_20px_rgba(35,165,89,0.28)]"
                      : "border-discord-divider"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile?.(p.userId)}
                    className="relative group"
                    title="Profil anzeigen"
                  >
                    <Avatar
                      username={p.username}
                      color={p.color}
                      avatarUrl={fullUser?.avatarUrl ?? p.avatarUrl}
                      size="xl"
                      speaking={p.speaking}
                    />
                    <div className="absolute -bottom-1 -right-1 flex gap-0.5">
                      {p.serverMuted ? (
                        <span
                          title="Vom Admin stummgeschaltet"
                          className="w-6 h-6 rounded-full bg-discord-red text-white flex items-center justify-center border-2 border-discord-dark"
                        >
                          <MicOff className="w-3.5 h-3.5" />
                        </span>
                      ) : p.deafened ? (
                        <span className="w-6 h-6 rounded-full bg-discord-red text-white flex items-center justify-center border-2 border-discord-dark">
                          <HeadphoneOff className="w-3.5 h-3.5" />
                        </span>
                      ) : p.muted ? (
                        <span className="w-6 h-6 rounded-full bg-discord-darkest text-discord-red flex items-center justify-center border-2 border-discord-dark">
                          <MicOff className="w-3.5 h-3.5" />
                        </span>
                      ) : null}
                    </div>
                  </button>

                  <div className="text-center">
                    <div className="font-semibold text-white text-sm">
                      {p.username}
                      {isMe && <span className="text-xs text-discord-muted ml-1">(Du)</span>}
                    </div>
                    <div className="text-[11px] text-discord-muted">
                      {p.serverMuted
                        ? "Server-Stumm (Admin)"
                        : p.listenOnly
                        ? "Nur Zuhören"
                        : p.deafened
                        ? "Taubgeschaltet"
                        : p.muted
                        ? "Stummgeschaltet"
                        : p.speaking
                        ? "Spricht..."
                        : "Verbunden"}
                    </div>
                  </div>

                  {!isMe && (
                    <div className="w-full flex items-center gap-2 pt-1">
                      <Volume2 className="w-3.5 h-3.5 text-discord-muted shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={vol}
                        onChange={(e) => onChangePeerVolume(p.socketId, e.target.value)}
                        className="flex-1 accent-discord-blurple cursor-pointer"
                      />
                      <span className="text-[11px] text-discord-muted w-8 text-right">
                        {Math.round(vol * 100)}%
                      </span>
                    </div>
                  )}

                  {/* Quick Admin Moderation Controls on Voice Card */}
                  {modAllowed && (
                    <div className="w-full pt-2 border-t border-discord-divider/60 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onModVoiceMute?.(p.userId, !p.serverMuted)}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition ${
                            p.serverMuted
                              ? "bg-discord-green/20 text-emerald-300 hover:bg-discord-green/30"
                              : "bg-discord-red/20 text-red-200 hover:bg-discord-red/30"
                          }`}
                        >
                          {p.serverMuted ? (
                            <>
                              <Mic className="w-3 h-3" /> Entstummen
                            </>
                          ) : (
                            <>
                              <MicOff className="w-3 h-3" /> Stumm
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onModVoiceDisconnect?.(p.userId)}
                          title="Aus Voice trennen"
                          className="py-1.5 px-2.5 rounded-lg bg-discord-darker hover:bg-discord-active text-discord-red text-[11px] font-semibold flex items-center gap-1 transition"
                        >
                          <PhoneOff className="w-3 h-3" /> Trennen
                        </button>
                      </div>

                      {otherVoiceChannels.length > 0 && (
                        <div className="flex items-center gap-1">
                          <ArrowRightLeft className="w-3 h-3 text-discord-muted shrink-0" />
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                onModVoiceMove?.(p.userId, e.target.value);
                                e.target.value = "";
                              }
                            }}
                            className="flex-1 bg-discord-darkest text-discord-text text-[11px] px-2 py-1 rounded border border-discord-divider outline-none focus:border-discord-blurple"
                          >
                            <option value="">In Sprach-Channel verschieben...</option>
                            {otherVoiceChannels.map((vc) => (
                              <option key={vc.id} value={vc.id}>
                                🔊 {vc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {audioDevices.length > 0 && (
            <div className="mt-5 p-3.5 rounded-xl bg-discord-darkest/70 border border-discord-divider">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                Mikrofon-Eingabegerät
              </label>
              <select
                value={selectedMicId}
                onChange={(e) => onSwitchMic(e.target.value)}
                className="w-full bg-discord-darker text-white text-xs px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple"
              >
                <option value="">Standard-Mikrofon</option>
                {audioDevices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Mikrofon ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="px-5 py-4 bg-discord-darkest border-t border-discord-divider flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onToggleMute}
            disabled={listenOnly || serverMuted}
            className={`px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition disabled:opacity-40 ${
              muted || serverMuted
                ? "bg-discord-red/20 text-red-300 border border-discord-red/40"
                : "bg-discord-hover hover:bg-discord-active text-white"
            }`}
          >
            {muted || serverMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{serverMuted ? "Server-Stumm" : muted ? "Stumm" : "Mikro an"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDeafen}
            className={`px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition ${
              deafened
                ? "bg-discord-red/20 text-red-300 border border-discord-red/40"
                : "bg-discord-hover hover:bg-discord-active text-white"
            }`}
          >
            {deafened ? <HeadphoneOff className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
            <span>{deafened ? "Taub" : "Ton an"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onLeave();
              onClose();
            }}
            className="px-4 py-2.5 rounded-xl font-semibold text-sm bg-discord-red hover:brightness-110 text-white flex items-center gap-2 transition"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Trennen</span>
          </button>
        </div>
      </div>
    </div>
  );
}
