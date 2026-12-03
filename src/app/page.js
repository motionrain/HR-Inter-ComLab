"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { io } from "socket.io-client";
import Sidebar from "./components/Sidebar";
import ChatArea from "./components/ChatArea";
import ShareModal from "./components/ShareModal";
import ChannelModal from "./components/ChannelModal";
import ProfileModal from "./components/ProfileModal";
import UserProfileModal from "./components/UserProfileModal";
import AdminModal from "./components/AdminModal";
import VoiceStageModal from "./components/VoiceStageModal";
import AuthScreen from "./components/AuthScreen";
import { useVoice } from "./hooks/useVoice";

function playNotificationBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  } catch (_) {}
}

export default function HomePage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const [serverName, setServerName] = useState("HR inter ComLab");
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [publicUsers, setPublicUsers] = useState([]);
  const [customEmojis, setCustomEmojis] = useState([]);
  const [settings, setSettings] = useState({});
  const [messagesByChannel, setMessagesByChannel] = useState({});
  const [activeChannelId, setActiveChannelId] = useState("allgemein");
  const [unreadCounts, setUnreadCounts] = useState({});
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingByChannel, setTypingByChannel] = useState({});
  const [voiceState, setVoiceState] = useState({});
  const [connected, setConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState("");

  // Modals
  const [shareOpen, setShareOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [selectedProfileUserId, setSelectedProfileUserId] = useState(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [voiceStageOpen, setVoiceStageOpen] = useState(false);
  const [channelModal, setChannelModal] = useState({
    open: false,
    mode: "create",
    initialType: "text",
    channelToEdit: null,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const socketRef = useRef(null);
  const activeChannelRef = useRef(activeChannelId);
  const currentUserRef = useRef(currentUser);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    activeChannelRef.current = activeChannelId;
  }, [activeChannelId]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? "" : prev));
    }, 4500);
  }, []);

  const voice = useVoice({ socketRef, onToast: showToast });
  const voiceRef = useRef(voice);
  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  const fetchAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      const data = await res.json();
      setAuthStatus(data);
      setCurrentUser(data.user || null);
    } catch (_) {
      setAuthStatus({ needsSetup: false, allowRegistration: true, user: null });
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (!currentUser?.userId) return;

    const socket = io({
      transports: ["websocket", "polling"],
      withCredentials: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("connect_error", (err) => {
      if (err?.message === "UNAUTHORIZED") {
        setCurrentUser(null);
        fetchAuthStatus();
      }
    });

    socket.on("auth:kicked", ({ reason } = {}) => {
      voiceRef.current.forceCleanup();
      setCurrentUser(null);
      showToast(reason || "Sitzung beendet.");
      fetchAuthStatus();
    });

    socket.on("init:state", (data) => {
      setServerName(data.serverName || "HR inter ComLab");
      if (data.currentUser) setCurrentUser(data.currentUser);
      setRoles(data.roles || []);
      setSettings(data.settings || {});
      setAllUsers(data.allUsers || []);
      setPublicUsers(data.publicUsers || []);
      setCustomEmojis(data.customEmojis || []);

      const nextChannels = data.channels || [];
      setChannels(nextChannels);
      setMessagesByChannel(data.messages || {});

      const textChs = nextChannels.filter((c) => c.type !== "voice");
      if (
        textChs.length > 0 &&
        !textChs.some((c) => c.id === activeChannelRef.current)
      ) {
        setActiveChannelId(textChs[0].id);
      }
    });

    socket.on("user:self-updated", (u) => {
      if (u) setCurrentUser(u);
    });

    socket.on("users:online", (users) => {
      setOnlineUsers(users || []);
    });

    socket.on("users:public", (users) => {
      setPublicUsers(users || []);
    });

    socket.on("emojis:updated", (list) => {
      setCustomEmojis(list || []);
    });

    socket.on("voice:state", (vState) => {
      setVoiceState(vState || {});
    });

    socket.on("voice:signal", (payload) => {
      voiceRef.current.handleIncomingSignal(payload);
    });

    socket.on("voice:peer-left", ({ socketId }) => {
      voiceRef.current.handlePeerLeft(socketId);
    });

    socket.on("voice:server-muted", (payload) => {
      voiceRef.current.handleServerMuted(payload);
    });

    socket.on("voice:moved", (payload) => {
      voiceRef.current.handleMovedToChannel(payload);
    });

    socket.on("voice:force-leave", ({ reason } = {}) => {
      voiceRef.current.forceCleanup();
      setVoiceStageOpen(false);
      if (reason) showToast(reason);
    });

    socket.on("message:new", (msg) => {
      setMessagesByChannel((prev) => ({
        ...prev,
        [msg.channelId]: [...(prev[msg.channelId] || []), msg],
      }));

      const isFromOther = msg.userId !== currentUserRef.current?.userId;
      const isOtherChannel = msg.channelId !== activeChannelRef.current;
      const isDnd = currentUserRef.current?.presence === "dnd";

      if (isFromOther && isOtherChannel) {
        setUnreadCounts((prev) => ({
          ...prev,
          [msg.channelId]: (prev[msg.channelId] || 0) + 1,
        }));
      }

      if (
        isFromOther &&
        !isDnd &&
        soundEnabledRef.current &&
        (isOtherChannel || document.hidden)
      ) {
        playNotificationBeep();
      }
    });

    socket.on("message:updated", (updatedMsg) => {
      setMessagesByChannel((prev) => {
        const list = prev[updatedMsg.channelId] || [];
        return {
          ...prev,
          [updatedMsg.channelId]: list.map((m) =>
            m.id === updatedMsg.id ? updatedMsg : m
          ),
        };
      });
    });

    socket.on("message:deleted", ({ channelId, deletedMessageId }) => {
      setMessagesByChannel((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] || []).filter((m) => m.id !== deletedMessageId),
      }));
    });

    socket.on("typing:update", ({ channelId, userId, username, isTyping }) => {
      setTypingByChannel((prev) => {
        const current = prev[channelId] || [];
        const filtered = current.filter((u) => u.userId !== userId);
        return {
          ...prev,
          [channelId]: isTyping ? [...filtered, { userId, username }] : filtered,
        };
      });
    });

    socket.on("typing:clear-user", ({ userId }) => {
      setTypingByChannel((prev) => {
        const next = {};
        for (const [chId, list] of Object.entries(prev)) {
          next[chId] = list.filter((u) => u.userId !== userId);
        }
        return next;
      });
    });

    return () => {
      voiceRef.current.forceCleanup();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [currentUser?.userId, fetchAuthStatus, showToast]);

  const userMap = useMemo(() => {
    const map = {};
    for (const u of publicUsers) map[u.userId] = u;
    for (const u of allUsers) map[u.userId] = u;
    for (const u of onlineUsers) map[u.userId] = u;
    if (currentUser?.userId) map[currentUser.userId] = currentUser;
    return map;
  }, [publicUsers, allUsers, onlineUsers, currentUser]);

  const handleLogout = useCallback(async () => {
    voice.leaveVoiceChannel();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (_) {}
    socketRef.current?.disconnect();
    setCurrentUser(null);
    fetchAuthStatus();
  }, [fetchAuthStatus, voice]);

  const handleSelectChannel = useCallback((channelId) => {
    setActiveChannelId(channelId);
    setUnreadCounts((prev) => ({ ...prev, [channelId]: 0 }));
  }, []);

  const handleSaveChannel = useCallback(
    (payload, cb) => {
      const event = channelModal.mode === "edit" ? "channel:update" : "channel:create";
      socketRef.current?.emit(event, payload, (res) => {
        if (res?.channel && channelModal.mode === "create" && res.channel.type === "text") {
          setActiveChannelId(res.channel.id);
        }
        cb?.(res);
      });
    },
    [channelModal.mode]
  );

  const handleDeleteChannel = useCallback(
    (ch) => {
      const kind = ch.type === "voice" ? "Sprach-Channel" : "Channel";
      if (!window.confirm(`${kind} „${ch.name}“ wirklich löschen?`)) return;
      socketRef.current?.emit("channel:delete", { channelId: ch.id }, (res) => {
        if (res?.error) showToast(res.error);
      });
    },
    [showToast]
  );

  const handleSendMessage = useCallback(
    ({ text, image, attachments, replyTo }) => {
      socketRef.current?.emit(
        "message:send",
        { channelId: activeChannelId, text, image, attachments, replyTo },
        (res) => {
          if (res?.error) showToast(res.error);
        }
      );
    },
    [activeChannelId, showToast]
  );

  const handleDeleteMessage = useCallback(
    (messageId) => {
      socketRef.current?.emit("message:delete", {
        channelId: activeChannelId,
        messageId,
      });
    },
    [activeChannelId]
  );

  const handleToggleReaction = useCallback(
    (messageId, emoji) => {
      socketRef.current?.emit("message:react", {
        channelId: activeChannelId,
        messageId,
        emoji,
      });
    },
    [activeChannelId]
  );

  const handleTypingChange = useCallback(
    (isTyping) => {
      socketRef.current?.emit(isTyping ? "typing:start" : "typing:stop", {
        channelId: activeChannelId,
      });
    },
    [activeChannelId]
  );

  const handleUpdatePresence = useCallback(
    (payload) => {
      socketRef.current?.emit("user:update-presence", payload, (res) => {
        if (res?.error) showToast(res.error);
      });
    },
    [showToast]
  );

  const handleCreateCustomEmoji = useCallback(
    (payload, cb) => {
      socketRef.current?.emit("emoji:create", payload, (res) => {
        if (res?.emoji) showToast(`Eigenes Emoji :${res.emoji.shortcode}: hinzugefügt!`);
        cb?.(res);
      });
    },
    [showToast]
  );

  const handleDeleteCustomEmoji = useCallback(
    (emojiId) => {
      socketRef.current?.emit("emoji:delete", { emojiId }, (res) => {
        if (res?.error) showToast(res.error);
      });
    },
    [showToast]
  );

  // Moderation handlers
  const handleModKick = useCallback(
    (targetUserId, reason, cb) => {
      socketRef.current?.emit("mod:kick", { targetUserId, reason }, (res) => {
        if (res?.error) showToast(res.error);
        else showToast("Benutzer wurde gekickt.");
        cb?.(res);
      });
    },
    [showToast]
  );

  const handleModVoiceMute = useCallback(
    (targetUserId, muted, cb) => {
      socketRef.current?.emit("mod:voice-mute", { targetUserId, muted }, (res) => {
        if (res?.error) showToast(res.error);
        cb?.(res);
      });
    },
    [showToast]
  );

  const handleModVoiceMove = useCallback(
    (targetUserId, targetChannelId, cb) => {
      socketRef.current?.emit("mod:voice-move", { targetUserId, targetChannelId }, (res) => {
        if (res?.error) showToast(res.error);
        else showToast("Benutzer wurde verschoben.");
        cb?.(res);
      });
    },
    [showToast]
  );

  const handleModVoiceDisconnect = useCallback(
    (targetUserId, cb) => {
      socketRef.current?.emit("mod:voice-disconnect", { targetUserId }, (res) => {
        if (res?.error) showToast(res.error);
        else showToast("Benutzer aus dem Sprachkanal getrennt.");
        cb?.(res);
      });
    },
    [showToast]
  );

  if (authLoading) {
    return (
      <div className="h-[100dvh] w-screen bg-discord-darkest flex flex-col items-center justify-center gap-3 text-discord-muted">
        <img src="/logo.svg" alt="HR inter ComLab" className="w-14 h-14 rounded-2xl animate-pulse" />
        <span className="text-sm">Lade HR inter ComLab...</span>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        authStatus={authStatus}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setAuthStatus((prev) => ({ ...(prev || {}), needsSetup: false, user }));
        }}
      />
    );
  }

  const textChannels = channels.filter((c) => c.type !== "voice");
  const voiceChannels = channels.filter((c) => c.type === "voice");
  const activeChannel =
    textChannels.find((c) => c.id === activeChannelId) || textChannels[0] || null;
  const activeVoiceChannel = voice.activeVoiceChannelId
    ? voiceChannels.find((c) => c.id === voice.activeVoiceChannelId)
    : null;
  const selectedProfileUser = selectedProfileUserId ? userMap[selectedProfileUserId] : null;
  const selectedProfileOnline = Boolean(
    selectedProfileUserId && onlineUsers.some((u) => u.userId === selectedProfileUserId)
  );

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-discord-dark relative">
      {toast && (
        <div className="fixed top-4 right-4 z-[60] max-w-sm bg-discord-darkest border border-discord-blurple text-white text-xs px-4 py-3 rounded-xl shadow-2xl">
          {toast}
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          serverName={serverName}
          channels={channels}
          activeChannelId={activeChannel?.id}
          unreadCounts={unreadCounts}
          onlineUsers={onlineUsers}
          allUsers={allUsers}
          userMap={userMap}
          roles={roles}
          settings={settings}
          currentUser={currentUser}
          connected={connected}
          soundEnabled={soundEnabled}
          voiceState={voiceState}
          voice={voice}
          onSelectChannel={handleSelectChannel}
          onOpenCreateChannel={(initialType) =>
            setChannelModal({ open: true, mode: "create", initialType, channelToEdit: null })
          }
          onOpenEditChannel={(ch) =>
            setChannelModal({ open: true, mode: "edit", initialType: ch.type, channelToEdit: ch })
          }
          onDeleteChannel={handleDeleteChannel}
          onOpenAdmin={() => setAdminModalOpen(true)}
          onOpenShare={() => setShareOpen(true)}
          onOpenProfile={() => setProfileModalOpen(true)}
          onOpenUserProfile={(uid) => setSelectedProfileUserId(uid)}
          onOpenVoiceStage={() => setVoiceStageOpen(true)}
          onUpdatePresence={handleUpdatePresence}
          onToggleSound={() => setSoundEnabled((prev) => !prev)}
          onLogout={handleLogout}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <ChatArea
          channel={activeChannel}
          messages={activeChannel ? messagesByChannel[activeChannel.id] || [] : []}
          currentUser={currentUser}
          userMap={userMap}
          customEmojis={customEmojis}
          typingUsers={activeChannel ? typingByChannel[activeChannel.id] || [] : []}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenShare={() => setShareOpen(true)}
          onOpenEditChannel={(ch) =>
            setChannelModal({ open: true, mode: "edit", initialType: ch.type, channelToEdit: ch })
          }
          onOpenUserProfile={(uid) => setSelectedProfileUserId(uid)}
          onSendMessage={handleSendMessage}
          onDeleteMessage={handleDeleteMessage}
          onToggleReaction={handleToggleReaction}
          onCreateCustomEmoji={handleCreateCustomEmoji}
          onDeleteCustomEmoji={handleDeleteCustomEmoji}
          onTypingChange={handleTypingChange}
        />
      </div>

      {/* Fußleiste */}
      <footer className="h-7 px-3 sm:px-4 bg-discord-darkest border-t border-discord-divider/60 flex items-center justify-between text-[11px] text-discord-muted shrink-0 select-none">
        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src="/logo.svg"
            alt="HR inter ComLab"
            className="w-3.5 h-3.5 rounded-[3px] shrink-0"
          />
          <span className="font-medium text-discord-text/90 truncate">{serverName}</span>
          <span className="hidden sm:inline text-discord-muted/70">
            · 100 % Lokaler Netzwerk-Chat (HTTPS &amp; Voice)
          </span>
        </div>
        <div className="shrink-0 font-medium text-discord-muted">© 2026 Hans Richter</div>
      </footer>

      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} />

      <ChannelModal
        isOpen={channelModal.open}
        mode={channelModal.mode}
        initialType={channelModal.initialType}
        channelToEdit={channelModal.channelToEdit}
        roles={roles}
        allUsers={allUsers}
        isAdmin={Boolean(currentUser.isAdmin || currentUser.isMasterAdmin)}
        onClose={() => setChannelModal((prev) => ({ ...prev, open: false }))}
        onSave={handleSaveChannel}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        currentUser={currentUser}
        roles={roles}
        onSave={(payload, cb) => socketRef.current?.emit("user:update-profile", payload, cb)}
        onClose={() => setProfileModalOpen(false)}
      />

      <UserProfileModal
        isOpen={Boolean(selectedProfileUser)}
        targetUser={selectedProfileUser}
        currentUser={currentUser}
        roles={roles}
        voiceChannels={voiceChannels}
        voiceState={voiceState}
        isOnline={selectedProfileOnline}
        onModVoiceMute={handleModVoiceMute}
        onModVoiceMove={handleModVoiceMove}
        onModVoiceDisconnect={handleModVoiceDisconnect}
        onModKick={handleModKick}
        onClose={() => setSelectedProfileUserId(null)}
      />

      <AdminModal
        isOpen={adminModalOpen}
        currentUser={currentUser}
        roles={roles}
        allUsers={allUsers}
        customEmojis={customEmojis}
        settings={settings}
        onClose={() => setAdminModalOpen(false)}
        onCreateRole={(p, cb) => socketRef.current?.emit("role:create", p, cb)}
        onDeleteRole={(roleId) => socketRef.current?.emit("role:delete", { roleId })}
        onCreateUser={(p, cb) => socketRef.current?.emit("admin:user-create", p, cb)}
        onUpdateUserRoles={(userId, roleIds, cb) =>
          socketRef.current?.emit("admin:user-roles", { userId, roleIds }, cb)
        }
        onSetUserStatus={(userId, status) =>
          socketRef.current?.emit("admin:user-status", { userId, status })
        }
        onResetPassword={(userId, newPassword, cb) =>
          socketRef.current?.emit("admin:user-reset-password", { userId, newPassword }, cb)
        }
        onDeleteUser={(userId) => socketRef.current?.emit("admin:user-delete", { userId })}
        onKickUser={handleModKick}
        onDeleteCustomEmoji={handleDeleteCustomEmoji}
        onUpdateSettings={(partial) => socketRef.current?.emit("admin:settings-update", partial)}
      />

      <VoiceStageModal
        isOpen={voiceStageOpen}
        channel={activeVoiceChannel}
        voiceChannels={voiceChannels}
        participants={activeVoiceChannel ? voiceState[activeVoiceChannel.id] || [] : []}
        currentUser={currentUser}
        userMap={userMap}
        muted={voice.muted}
        serverMuted={voice.serverMuted}
        deafened={voice.deafened}
        listenOnly={voice.listenOnly}
        voiceError={voice.voiceError}
        audioDevices={voice.audioDevices}
        selectedMicId={voice.selectedMicId}
        peerVolumes={voice.peerVolumes}
        onToggleMute={voice.toggleMute}
        onToggleDeafen={voice.toggleDeafen}
        onLeave={voice.leaveVoiceChannel}
        onSwitchMic={voice.switchMicrophone}
        onChangePeerVolume={voice.setPeerVolume}
        onModVoiceMute={handleModVoiceMute}
        onModVoiceMove={handleModVoiceMove}
        onModVoiceDisconnect={handleModVoiceDisconnect}
        onOpenUserProfile={(uid) => setSelectedProfileUserId(uid)}
        onClose={() => setVoiceStageOpen(false)}
      />
    </div>
  );
}
