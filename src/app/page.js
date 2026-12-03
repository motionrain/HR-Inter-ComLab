"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import Sidebar from "./components/Sidebar";
import ChatArea from "./components/ChatArea";
import ShareModal from "./components/ShareModal";
import CreateChannelModal from "./components/CreateChannelModal";
import ProfileModal from "./components/ProfileModal";

const STORAGE_KEY = "hr_inter_comlab_user_v1";

function generateUserId() {
  return "u_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
}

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
  const [currentUser, setCurrentUser] = useState(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [serverName, setServerName] = useState("HR inter ComLab");
  const [channels, setChannels] = useState([]);
  const [messagesByChannel, setMessagesByChannel] = useState({});
  const [activeChannelId, setActiveChannelId] = useState("allgemein");
  const [unreadCounts, setUnreadCounts] = useState({});
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingByChannel, setTypingByChannel] = useState({});
  const [connected, setConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [shareOpen, setShareOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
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

  // Load saved user from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.username) {
          setCurrentUser(parsed);
          return;
        }
      }
    } catch (_) {}
    setProfileModalOpen(true);
  }, []);

  // Connect Socket.IO once user is ready
  useEffect(() => {
    if (!currentUser) return;

    const socket = io({
      transports: ["websocket", "polling"],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("user:join", currentUserRef.current);
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("init:state", (data) => {
      setServerName(data.serverName || "HR inter ComLab");
      setChannels(data.channels || []);
      setMessagesByChannel(data.messages || {});
      if (
        data.channels?.length > 0 &&
        !data.channels.some((c) => c.id === activeChannelRef.current)
      ) {
        setActiveChannelId(data.channels[0].id);
      }
    });

    socket.on("users:online", (users) => {
      setOnlineUsers(users || []);
    });

    socket.on("channel:created", (channel) => {
      setChannels((prev) =>
        prev.some((c) => c.id === channel.id) ? prev : [...prev, channel]
      );
      setMessagesByChannel((prev) => ({
        ...prev,
        [channel.id]: prev[channel.id] || [],
      }));
    });

    socket.on("channel:deleted", ({ channelId }) => {
      setChannels((prev) => prev.filter((c) => c.id !== channelId));
      setMessagesByChannel((prev) => {
        const next = { ...prev };
        delete next[channelId];
        return next;
      });
      if (activeChannelRef.current === channelId) {
        setActiveChannelId("allgemein");
      }
    });

    socket.on("message:new", (msg) => {
      setMessagesByChannel((prev) => ({
        ...prev,
        [msg.channelId]: [...(prev[msg.channelId] || []), msg],
      }));

      const isFromOther = msg.userId !== currentUserRef.current?.userId;
      const isOtherChannel = msg.channelId !== activeChannelRef.current;

      if (isFromOther && isOtherChannel) {
        setUnreadCounts((prev) => ({
          ...prev,
          [msg.channelId]: (prev[msg.channelId] || 0) + 1,
        }));
      }

      if (isFromOther && soundEnabledRef.current && (isOtherChannel || document.hidden)) {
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
      socket.disconnect();
      socketRef.current = null;
    };
  }, [currentUser?.userId]);

  const handleSaveProfile = useCallback(
    ({ username, color }) => {
      const updated = {
        userId: currentUser?.userId || generateUserId(),
        username,
        color,
      };
      setCurrentUser(updated);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (_) {}
      if (socketRef.current?.connected) {
        socketRef.current.emit("user:update", { username, color });
      }
      setProfileModalOpen(false);
    },
    [currentUser]
  );

  const handleSelectChannel = useCallback((channelId) => {
    setActiveChannelId(channelId);
    setUnreadCounts((prev) => ({ ...prev, [channelId]: 0 }));
  }, []);

  const handleCreateChannel = useCallback((payload, cb) => {
    socketRef.current?.emit("channel:create", payload, (res) => {
      if (res?.channel) {
        setActiveChannelId(res.channel.id);
      }
      if (cb) cb(res);
    });
  }, []);

  const handleDeleteChannel = useCallback((ch) => {
    if (!window.confirm(`Channel #${ch.name} und alle Nachrichten darin wirklich löschen?`)) {
      return;
    }
    socketRef.current?.emit("channel:delete", { channelId: ch.id });
  }, []);

  const handleSendMessage = useCallback(
    ({ text, image, replyTo }) => {
      socketRef.current?.emit("message:send", {
        channelId: activeChannelId,
        text,
        image,
        replyTo,
      });
    },
    [activeChannelId]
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

  const activeChannel =
    channels.find((c) => c.id === activeChannelId) || channels[0] || null;

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-discord-dark">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          serverName={serverName}
          channels={channels}
          activeChannelId={activeChannel?.id}
          unreadCounts={unreadCounts}
          onlineUsers={onlineUsers}
          currentUser={currentUser}
          connected={connected}
          soundEnabled={soundEnabled}
          onSelectChannel={handleSelectChannel}
          onOpenCreateChannel={() => setCreateChannelOpen(true)}
          onDeleteChannel={handleDeleteChannel}
          onOpenShare={() => setShareOpen(true)}
          onOpenProfile={() => setProfileModalOpen(true)}
          onToggleSound={() => setSoundEnabled((prev) => !prev)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <ChatArea
          channel={activeChannel}
          messages={activeChannel ? messagesByChannel[activeChannel.id] || [] : []}
          currentUser={currentUser}
          typingUsers={activeChannel ? typingByChannel[activeChannel.id] || [] : []}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenShare={() => setShareOpen(true)}
          onSendMessage={handleSendMessage}
          onDeleteMessage={handleDeleteMessage}
          onToggleReaction={handleToggleReaction}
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
            · 100 % Lokaler Netzwerk-Chat
          </span>
        </div>
        <div className="shrink-0 font-medium text-discord-muted">
          © 2026 Hans Richter
        </div>
      </footer>

      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} />

      <CreateChannelModal
        isOpen={createChannelOpen}
        onClose={() => setCreateChannelOpen(false)}
        onCreate={handleCreateChannel}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        canClose={Boolean(currentUser?.username)}
        currentUser={currentUser}
        onSave={handleSaveProfile}
        onClose={() => setProfileModalOpen(false)}
      />
    </div>
  );
}
