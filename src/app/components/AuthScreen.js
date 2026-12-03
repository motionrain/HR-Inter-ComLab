"use client";

import { useState } from "react";
import { ShieldCheck, Lock, User, LogIn, UserPlus, Clock, CheckCircle2 } from "lucide-react";

const AVATAR_COLORS = [
  "#5865f2",
  "#23a559",
  "#e67e22",
  "#e91e63",
  "#9b59b6",
  "#1abc9c",
  "#3498db",
  "#f1c40f",
  "#e74c3c",
  "#00bcd4",
];

export default function AuthScreen({ authStatus, onAuthenticated }) {
  const isSetup = Boolean(authStatus?.needsSetup);
  const canRegister = Boolean(authStatus?.allowRegistration);

  const [mode, setMode] = useState(isSetup ? "setup" : "login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [color, setColor] = useState(AVATAR_COLORS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingMessage, setPendingMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setPendingMessage("");

    const cleanName = username.trim();
    if (cleanName.length < 2) {
      setError("Benutzername muss mindestens 2 Zeichen lang sein.");
      return;
    }
    if (password.length < 4) {
      setError("Passwort muss mindestens 4 Zeichen lang sein.");
      return;
    }
    if ((isSetup || mode === "register") && password !== confirmPassword) {
      setError("Die beiden Passwörter stimmen nicht überein.");
      return;
    }

    const endpoint = isSetup
      ? "/api/auth/setup"
      : mode === "register"
      ? "/api/auth/register"
      : "/api/auth/login";

    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: cleanName, password, color }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Anmeldung fehlgeschlagen.");
        return;
      }
      if (data.pending) {
        setPendingMessage(
          `Dein Konto „${cleanName}“ wurde erstellt und wartet nun auf Freigabe durch den Master-Admin.`
        );
        setPassword("");
        setConfirmPassword("");
        setMode("login");
        return;
      }
      onAuthenticated(data.user);
    } catch (_) {
      setError("Verbindung zum lokalen Server fehlgeschlagen.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-screen bg-discord-darkest flex flex-col justify-between overflow-y-auto">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-discord-darker border border-discord-divider rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-6 pt-6 pb-5 text-center border-b border-discord-divider/70 bg-discord-dark/50">
            <img
              src="/logo.svg"
              alt="HR inter ComLab Logo"
              className="w-16 h-16 rounded-2xl mx-auto mb-3 shadow-lg"
            />
            <h1 className="text-xl font-extrabold text-white tracking-tight">
              HR <span className="text-indigo-400">inter</span> ComLab
            </h1>
            <p className="text-xs text-discord-muted mt-1">
              {isSetup
                ? "Ersteinrichtung — Master-Admin-Konto anlegen"
                : "Lokaler Netzwerk-Chat · HTTPS & Voice-Channels"}
            </p>
          </div>

          {/* Tabs (only when setup is complete & registration is allowed) */}
          {!isSetup && canRegister && (
            <div className="grid grid-cols-2 bg-discord-darkest/60 p-1.5 mx-6 mt-5 rounded-xl border border-discord-divider/50">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  mode === "login"
                    ? "bg-discord-blurple text-white shadow"
                    : "text-discord-muted hover:text-white"
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Anmelden</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                  setPendingMessage("");
                }}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  mode === "register"
                    ? "bg-discord-blurple text-white shadow"
                    : "text-discord-muted hover:text-white"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Neues Konto</span>
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {isSetup && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed flex gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">Master-Admin-Setup:</strong> Dieser erste
                  Account erhält volle Rechte über alle Text- &amp; Voice-Channels, Rollen und
                  Benutzerkonten im lokalen Netzwerk.
                </div>
              </div>
            )}

            {pendingMessage && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-100 text-xs flex gap-2 items-start">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{pendingMessage}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-discord-red/20 border border-discord-red/40 text-red-200 text-xs">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                Benutzername
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-discord-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isSetup ? "z.B. Hans" : "Dein Benutzername"}
                  maxLength={32}
                  autoFocus
                  autoComplete="username"
                  className="w-full bg-discord-darkest text-white pl-9 pr-3 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                Passwort
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-discord-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mindestens 4 Zeichen"
                  autoComplete={mode === "login" && !isSetup ? "current-password" : "new-password"}
                  className="w-full bg-discord-darkest text-white pl-9 pr-3 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
                />
              </div>
            </div>

            {(isSetup || mode === "register") && (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-1.5">
                    Passwort bestätigen
                  </label>
                  <div className="relative">
                    <CheckCircle2 className="w-4 h-4 text-discord-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Passwort wiederholen"
                      autoComplete="new-password"
                      className="w-full bg-discord-darkest text-white pl-9 pr-3 py-2.5 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-discord-muted mb-2">
                    Avatar-Farbe
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`w-7 h-7 rounded-full transition ${
                          color === c
                            ? "ring-2 ring-white ring-offset-2 ring-offset-discord-darker scale-110"
                            : "opacity-80 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg font-semibold text-sm bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-50 text-white transition mt-2"
            >
              {loading
                ? "Bitte warten..."
                : isSetup
                ? "Master-Admin anlegen & starten"
                : mode === "register"
                ? "Konto erstellen"
                : "Anmelden"}
            </button>

            {!isSetup && !canRegister && (
              <p className="text-[11px] text-center text-discord-muted">
                Neue Konten werden aktuell ausschließlich vom Master-Admin angelegt.
              </p>
            )}
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer className="h-8 px-4 bg-discord-darkest border-t border-discord-divider/50 flex items-center justify-between text-[11px] text-discord-muted shrink-0">
        <span>HR inter ComLab · 100 % Lokaler Netzwerk-Chat</span>
        <span>© 2026 Hans Richter</span>
      </footer>
    </div>
  );
}
