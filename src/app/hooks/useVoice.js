"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export function useVoice({ socketRef, onToast }) {
  const [activeVoiceChannelId, setActiveVoiceChannelId] = useState(null);
  const [muted, setMuted] = useState(false);
  const [serverMuted, setServerMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [listenOnly, setListenOnly] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedMicId, setSelectedMicId] = useState("");
  const [peerVolumes, setPeerVolumes] = useState({});
  const [connectionCount, setConnectionCount] = useState(0);

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const audioCtxRef = useRef(null);
  const analyserTimerRef = useRef(null);
  const activeChannelRef = useRef(null);
  const mutedRef = useRef(false);
  const serverMutedRef = useRef(false);
  const deafenedRef = useRef(false);
  const listenOnlyRef = useRef(false);
  const speakingRef = useRef(false);

  useEffect(() => {
    activeChannelRef.current = activeVoiceChannelId;
  }, [activeVoiceChannelId]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    serverMutedRef.current = serverMuted;
  }, [serverMuted]);

  useEffect(() => {
    deafenedRef.current = deafened;
  }, [deafened]);

  useEffect(() => {
    listenOnlyRef.current = listenOnly;
  }, [listenOnly]);

  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
    } catch (_) {}
  }, []);

  const stopSpeakingDetector = useCallback(() => {
    if (analyserTimerRef.current) {
      clearInterval(analyserTimerRef.current);
      analyserTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch (_) {}
      audioCtxRef.current = null;
    }
    if (speakingRef.current) {
      speakingRef.current = false;
      setSpeaking(false);
      socketRef.current?.emit("voice:media-state", { speaking: false });
    }
  }, [socketRef]);

  const startSpeakingDetector = useCallback(
    (stream) => {
      stopSpeakingDetector();
      if (!stream || stream.getAudioTracks().length === 0) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.fftSize);
        let silenceTicks = 0;

        analyserTimerRef.current = setInterval(() => {
          if (
            mutedRef.current ||
            serverMutedRef.current ||
            deafenedRef.current ||
            listenOnlyRef.current
          ) {
            if (speakingRef.current) {
              speakingRef.current = false;
              setSpeaking(false);
              socketRef.current?.emit("voice:media-state", { speaking: false });
            }
            return;
          }
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const nowSpeaking = rms > 0.028;

          if (nowSpeaking) {
            silenceTicks = 0;
            if (!speakingRef.current) {
              speakingRef.current = true;
              setSpeaking(true);
              socketRef.current?.emit("voice:media-state", { speaking: true });
            }
          } else if (speakingRef.current) {
            silenceTicks++;
            if (silenceTicks >= 4) {
              speakingRef.current = false;
              setSpeaking(false);
              socketRef.current?.emit("voice:media-state", { speaking: false });
            }
          }
        }, 110);
      } catch (_) {}
    },
    [socketRef, stopSpeakingDetector]
  );

  const closePeer = useCallback((peerSocketId) => {
    const entry = peersRef.current.get(peerSocketId);
    if (!entry) return;
    try {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    } catch (_) {}
    if (entry.audioEl) {
      try {
        entry.audioEl.pause();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
      } catch (_) {}
    }
    peersRef.current.delete(peerSocketId);
    setConnectionCount(peersRef.current.size);
  }, []);

  const cleanupAllLocal = useCallback(() => {
    stopSpeakingDetector();
    for (const sid of Array.from(peersRef.current.keys())) {
      closePeer(sid);
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch (_) {}
      }
      localStreamRef.current = null;
    }
    setActiveVoiceChannelId(null);
    setSpeaking(false);
    setListenOnly(false);
    setConnectionCount(0);
  }, [closePeer, stopSpeakingDetector]);

  const createPeerConnection = useCallback(
    (peerSocketId) => {
      if (peersRef.current.has(peerSocketId)) {
        return peersRef.current.get(peerSocketId);
      }

      const pc = new RTCPeerConnection({ iceServers: [] });
      const entry = { pc, audioEl: null, pendingIce: [] };
      peersRef.current.set(peerSocketId, entry);
      setConnectionCount(peersRef.current.size);

      if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      } else {
        try {
          pc.addTransceiver("audio", { direction: "recvonly" });
        } catch (_) {}
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socketRef.current?.emit("voice:signal", {
            targetSocketId: peerSocketId,
            signal: { type: "candidate", candidate: event.candidate },
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams?.[0] || new MediaStream([event.track]);
        let audioEl = entry.audioEl;
        if (!audioEl) {
          audioEl = document.createElement("audio");
          audioEl.autoplay = true;
          audioEl.playsInline = true;
          audioEl.style.display = "none";
          document.body.appendChild(audioEl);
          entry.audioEl = audioEl;
        }
        audioEl.srcObject = remoteStream;
        audioEl.muted = deafenedRef.current;
        const vol = peerVolumes[peerSocketId] ?? 1;
        audioEl.volume = Math.max(0, Math.min(1, vol));
        audioEl.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeer(peerSocketId);
        }
      };

      return entry;
    },
    [closePeer, peerVolumes, socketRef]
  );

  const initiateOfferTo = useCallback(
    async (peerSocketId) => {
      try {
        const entry = createPeerConnection(peerSocketId);
        const offer = await entry.pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: false,
        });
        await entry.pc.setLocalDescription(offer);
        socketRef.current?.emit("voice:signal", {
          targetSocketId: peerSocketId,
          signal: { type: "offer", sdp: offer },
        });
      } catch (err) {
        console.error("[Voice] Offer-Fehler:", err);
      }
    },
    [createPeerConnection, socketRef]
  );

  const handleIncomingSignal = useCallback(
    async ({ fromSocketId, signal }) => {
      if (!activeChannelRef.current || !fromSocketId || !signal) return;
      try {
        const entry = createPeerConnection(fromSocketId);
        const pc = entry.pc;

        if (signal.type === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          for (const cand of entry.pendingIce) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch (_) {}
          }
          entry.pendingIce = [];

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socketRef.current?.emit("voice:signal", {
            targetSocketId: fromSocketId,
            signal: { type: "answer", sdp: answer },
          });
        } else if (signal.type === "answer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          for (const cand of entry.pendingIce) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch (_) {}
          }
          entry.pendingIce = [];
        } else if (signal.type === "candidate" && signal.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            entry.pendingIce.push(signal.candidate);
          }
        }
      } catch (err) {
        console.error("[Voice] Signaling-Fehler:", err);
      }
    },
    [createPeerConnection, socketRef]
  );

  const acquireMicrophone = useCallback(async (deviceId = "") => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error(
        "Mikrofon-API nicht verfügbar. Bitte öffne HR inter ComLab über HTTPS (https://...)."
      );
    }
    const audioConstraint = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };
    if (deviceId) {
      audioConstraint.deviceId = { exact: deviceId };
    }
    return navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: false });
  }, []);

  const joinVoiceChannel = useCallback(
    async (channelId) => {
      if (!socketRef.current?.connected) return;
      if (activeChannelRef.current === channelId) return;

      setVoiceError("");
      if (activeChannelRef.current) {
        socketRef.current.emit("voice:leave");
        cleanupAllLocal();
      }

      let stream = null;
      let isListenOnly = false;
      try {
        stream = await acquireMicrophone(selectedMicId);
        localStreamRef.current = stream;
        for (const t of stream.getAudioTracks()) {
          t.enabled = !mutedRef.current && !deafenedRef.current && !serverMutedRef.current;
        }
        await refreshDevices();
      } catch (err) {
        isListenOnly = true;
        const msg =
          err?.name === "NotAllowedError"
            ? "Mikrofon-Zugriff abgelehnt — du bist im Modus „Nur Zuhören“ beigetreten."
            : err?.name === "NotFoundError"
            ? "Kein Mikrofon erkannt — du bist im Modus „Nur Zuhören“ beigetreten."
            : `${err?.message || "Mikrofon nicht verfügbar"} — Modus „Nur Zuhören“ aktiv.`;
        setVoiceError(msg);
        onToast?.(msg);
      }

      setListenOnly(isListenOnly);
      listenOnlyRef.current = isListenOnly;
      if (isListenOnly) {
        setMuted(true);
        mutedRef.current = true;
      }

      socketRef.current.emit(
        "voice:join",
        {
          channelId,
          muted: isListenOnly ? true : mutedRef.current,
          deafened: deafenedRef.current,
          listenOnly: isListenOnly,
        },
        async (res) => {
          if (res?.error) {
            cleanupAllLocal();
            setVoiceError(res.error);
            onToast?.(res.error);
            return;
          }
          if (res?.serverMuted) {
            setServerMuted(true);
            serverMutedRef.current = true;
            setMuted(true);
            mutedRef.current = true;
            if (localStreamRef.current) {
              for (const t of localStreamRef.current.getAudioTracks()) t.enabled = false;
            }
          }
          setActiveVoiceChannelId(channelId);
          activeChannelRef.current = channelId;
          if (stream) startSpeakingDetector(stream);

          const peers = res?.peers || [];
          for (const peer of peers) {
            await initiateOfferTo(peer.socketId);
          }
        }
      );
    },
    [
      acquireMicrophone,
      cleanupAllLocal,
      initiateOfferTo,
      onToast,
      refreshDevices,
      selectedMicId,
      socketRef,
      startSpeakingDetector,
    ]
  );

  const leaveVoiceChannel = useCallback(() => {
    if (activeChannelRef.current) {
      socketRef.current?.emit("voice:leave");
    }
    cleanupAllLocal();
    setVoiceError("");
  }, [cleanupAllLocal, socketRef]);

  const handleServerMuted = useCallback(
    ({ muted: isSrvMuted, byUsername }) => {
      setServerMuted(Boolean(isSrvMuted));
      serverMutedRef.current = Boolean(isSrvMuted);
      if (isSrvMuted) {
        setMuted(true);
        mutedRef.current = true;
        if (localStreamRef.current) {
          for (const t of localStreamRef.current.getAudioTracks()) t.enabled = false;
        }
        onToast?.(`Du wurdest von ${byUsername || "einem Admin"} serverseitig stummgeschaltet.`);
      } else {
        if (!listenOnlyRef.current && !deafenedRef.current) {
          setMuted(false);
          mutedRef.current = false;
          if (localStreamRef.current) {
            for (const t of localStreamRef.current.getAudioTracks()) t.enabled = true;
          }
        }
        onToast?.(`Deine Server-Stummschaltung wurde von ${byUsername || "einem Admin"} aufgehoben.`);
      }
    },
    [onToast]
  );

  const handleMovedToChannel = useCallback(
    async ({ targetChannelId, targetChannelName, byUsername }) => {
      onToast?.(
        `Du wurdest von ${byUsername || "einem Admin"} in „${targetChannelName}“ verschoben.`
      );
      await joinVoiceChannel(targetChannelId);
    },
    [joinVoiceChannel, onToast]
  );

  const toggleMute = useCallback(() => {
    if (serverMutedRef.current) {
      onToast?.("Du bist von einem Admin serverseitig stummgeschaltet.");
      return;
    }
    if (listenOnlyRef.current) {
      onToast?.("Kein Mikrofon aktiv (Modus „Nur Zuhören“).");
      return;
    }
    const nextMuted = !mutedRef.current;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (!nextMuted && deafenedRef.current) {
      setDeafened(false);
      deafenedRef.current = false;
      for (const entry of peersRef.current.values()) {
        if (entry.audioEl) entry.audioEl.muted = false;
      }
    }
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = !nextMuted;
      }
    }
    socketRef.current?.emit("voice:media-state", {
      muted: nextMuted,
      deafened: deafenedRef.current,
    });
  }, [onToast, socketRef]);

  const toggleDeafen = useCallback(() => {
    const nextDeafened = !deafenedRef.current;
    setDeafened(nextDeafened);
    deafenedRef.current = nextDeafened;

    if (nextDeafened) {
      setMuted(true);
      mutedRef.current = true;
    } else if (!listenOnlyRef.current && !serverMutedRef.current) {
      setMuted(false);
      mutedRef.current = false;
    }

    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = !mutedRef.current && !serverMutedRef.current;
      }
    }
    for (const entry of peersRef.current.values()) {
      if (entry.audioEl) entry.audioEl.muted = nextDeafened;
    }

    socketRef.current?.emit("voice:media-state", {
      muted: mutedRef.current,
      deafened: nextDeafened,
    });
  }, [socketRef]);

  const switchMicrophone = useCallback(
    async (newDeviceId) => {
      setSelectedMicId(newDeviceId);
      if (!activeChannelRef.current) return;
      try {
        const newStream = await acquireMicrophone(newDeviceId);
        const newTrack = newStream.getAudioTracks()[0];
        if (!newTrack) return;
        newTrack.enabled = !mutedRef.current && !deafenedRef.current && !serverMutedRef.current;

        for (const entry of peersRef.current.values()) {
          const sender = entry.pc.getSenders().find((s) => s.track?.kind === "audio");
          if (sender) {
            await sender.replaceTrack(newTrack);
          }
        }

        if (localStreamRef.current) {
          for (const oldTrack of localStreamRef.current.getTracks()) oldTrack.stop();
        }
        localStreamRef.current = newStream;
        setListenOnly(false);
        listenOnlyRef.current = false;
        startSpeakingDetector(newStream);
      } catch (_) {
        onToast?.("Mikrofon konnte nicht gewechselt werden.");
      }
    },
    [acquireMicrophone, onToast, startSpeakingDetector]
  );

  const setPeerVolume = useCallback((peerSocketId, vol) => {
    const clamped = Math.max(0, Math.min(1, Number(vol)));
    setPeerVolumes((prev) => ({ ...prev, [peerSocketId]: clamped }));
    const entry = peersRef.current.get(peerSocketId);
    if (entry?.audioEl) {
      entry.audioEl.volume = clamped;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupAllLocal();
    };
  }, [cleanupAllLocal]);

  return {
    activeVoiceChannelId,
    muted,
    serverMuted,
    deafened,
    listenOnly,
    speaking,
    voiceError,
    audioDevices,
    selectedMicId,
    peerVolumes,
    connectionCount,
    joinVoiceChannel,
    leaveVoiceChannel,
    toggleMute,
    toggleDeafen,
    switchMicrophone,
    setPeerVolume,
    refreshDevices,
    handleIncomingSignal,
    handlePeerLeft: closePeer,
    handleServerMuted,
    handleMovedToChannel,
    forceCleanup: cleanupAllLocal,
  };
}
