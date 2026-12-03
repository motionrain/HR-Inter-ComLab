"use client";

import { useEffect, useState } from "react";
import { X, Copy, Check, Wifi, Smartphone, RefreshCw } from "lucide-react";

async function copyTextFallback(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }
  // Fallback for HTTP LAN origins
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch (_) {
    return false;
  }
}

export default function ShareModal({ isOpen, onClose }) {
  const [info, setInfo] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function fetchInfo() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/network-info", { cache: "no-store" });
      if (!res.ok) throw new Error("Netzwerk-Infos konnten nicht geladen werden.");
      const data = await res.json();
      setInfo(data);
      setSelectedIdx(0);
    } catch (err) {
      setError(err.message || "Fehler beim Laden.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchInfo();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeIface = info?.interfaces?.[selectedIdx] || null;

  async function handleCopy() {
    if (!activeIface?.url) return;
    const ok = await copyTextFallback(activeIface.url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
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
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-discord-divider bg-discord-darkest/60">
          <div className="flex items-center gap-2.5">
            <div className="relative shrink-0">
              <img
                src="/logo.svg"
                alt="HR inter ComLab Logo"
                className="w-9 h-9 rounded-lg shadow"
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-discord-darkest flex items-center justify-center">
                <Wifi className="w-2.5 h-2.5 text-discord-green" />
              </span>
            </div>
            <div>
              <h2 className="font-bold text-white text-base">Im Netzwerk teilen</h2>
              <p className="text-xs text-discord-muted">100 % lokal — nur in deinem WLAN / LAN</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-discord-muted hover:text-white hover:bg-discord-hover transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {loading && !info && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-discord-muted">
              <RefreshCw className="w-6 h-6 animate-spin text-discord-blurple" />
              <span className="text-sm">Suche lokale Netzwerk-Adressen...</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-discord-red/20 border border-discord-red/40 text-red-200 text-sm">
              {error}
            </div>
          )}

          {activeIface && (
            <>
              {/* Interface selector if multiple LAN adapters exist */}
              {info.interfaces.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-discord-muted mb-1.5">
                    Netzwerkadapter wählen
                  </label>
                  <select
                    value={selectedIdx}
                    onChange={(e) => setSelectedIdx(Number(e.target.value))}
                    className="w-full bg-discord-darkest text-sm text-white px-3 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple"
                  >
                    {info.interfaces.map((iface, idx) => (
                      <option key={`${iface.name}-${iface.address}`} value={idx}>
                        {iface.address} ({iface.name}){iface.preferred ? " ★ Empfohlen" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* QR Code */}
              <div className="flex flex-col items-center">
                <div className="bg-white p-3.5 rounded-2xl shadow-lg">
                  <img
                    src={activeIface.qrDataUrl}
                    alt={`QR Code für ${activeIface.url}`}
                    className="w-56 h-56 block"
                  />
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs text-discord-muted">
                  <Smartphone className="w-4 h-4 text-discord-green" />
                  <span>Handy-Kamera draufhalten &amp; sofort mitchatten</span>
                </div>
              </div>

              {/* Copyable Link */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-discord-muted mb-1.5">
                  Direktlink für Browser im LAN
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={activeIface.url}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 bg-discord-darkest text-sm font-mono text-white px-3 py-2.5 rounded-lg border border-discord-divider outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`px-3.5 py-2.5 rounded-lg font-medium text-sm flex items-center gap-1.5 transition shrink-0 ${
                      copied
                        ? "bg-discord-green text-white"
                        : "bg-discord-blurple hover:bg-discord-blurpleHover text-white"
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Kopiert</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Kopieren</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Hint */}
              <div className="bg-discord-darkest/70 border border-discord-divider/60 rounded-lg p-3 text-xs text-discord-muted leading-relaxed">
                <strong className="text-discord-text">Host:</strong> {info.hostname} ·{" "}
                <strong className="text-discord-text">Port:</strong> {info.port}
                <br />
                Alle Geräte müssen im selben lokalen Netzwerk (WLAN oder LAN) verbunden sein.
                Es werden keine Daten ins Internet gesendet.
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
