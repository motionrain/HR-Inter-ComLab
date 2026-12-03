"use client";

import { useState, useMemo, useRef } from "react";
import { Search, Plus, Upload, Trash2, X, Loader2 } from "lucide-react";

const EMOJI_CATEGORIES = [
  {
    id: "custom",
    label: "Eigene Emojis",
    icon: "✨",
    isCustom: true,
    items: [],
  },
  {
    id: "frequent",
    label: "Beliebt",
    icon: "⭐",
    items: [
      { e: "👍", k: "daumen hoch gut ok like" },
      { e: "❤️", k: "herz liebe rot love" },
      { e: "😂", k: "lachen tränen lustig lol" },
      { e: "🔥", k: "feuer heiß stark fire" },
      { e: "🎉", k: "party konfetti feiern" },
      { e: "✅", k: "haken erledigt check ok" },
      { e: "👀", k: "augen schauen sehen" },
      { e: "🙌", k: "hände hoch super yay" },
      { e: "😎", k: "cool sonnenbrille" },
      { e: "🤔", k: "denken grübeln hmm" },
      { e: "🚀", k: "rakete start schnell" },
      { e: "💯", k: "hundert perfekt 100" },
      { e: "👏", k: "klatschen applaus" },
      { e: "🙏", k: "danke bitte hände" },
      { e: "😅", k: "schwitzen lachen uff" },
      { e: "🤝", k: "handschlag deal abgemacht" },
    ],
  },
  {
    id: "faces",
    label: "Smileys",
    icon: "😀",
    items: [
      { e: "😀", k: "grinsen lächeln froh" },
      { e: "😃", k: "lachen glücklich" },
      { e: "😄", k: "freuen lachen" },
      { e: "😁", k: "zähne grinsen" },
      { e: "😆", k: "lachen xd" },
      { e: "🤣", k: "rofl lachen" },
      { e: "😊", k: "lächeln nett" },
      { e: "😉", k: "zwinkern" },
      { e: "😍", k: "verliebt herzen" },
      { e: "🥳", k: "party geburtstag feiern" },
      { e: "🤩", k: "sterne begeistert" },
      { e: "😏", k: "schmunzeln" },
      { e: "😒", k: "genervt" },
      { e: "🙄", k: "augenrollen" },
      { e: "😬", k: "peinlich grimasse" },
      { e: "😮", k: "überrascht wow" },
      { e: "😱", k: "schock angst" },
      { e: "😢", k: "traurig weinen" },
      { e: "😭", k: "heulen weinen" },
      { e: "😡", k: "wütend sauer" },
      { e: "🤯", k: "kopf explodiert krass" },
      { e: "😴", k: "schlafen müde" },
      { e: "🤒", k: "krank fieber" },
      { e: "🤓", k: "nerd brille schlau" },
      { e: "🤡", k: "clown" },
      { e: "👻", k: "geist" },
      { e: "💀", k: "totenkopf" },
      { e: "🤖", k: "roboter bot ki" },
    ],
  },
  {
    id: "hands",
    label: "Gesten",
    icon: "👋",
    items: [
      { e: "👋", k: "winken hallo tschüss" },
      { e: "👌", k: "ok perfekt" },
      { e: "✌️", k: "peace frieden" },
      { e: "🤞", k: "daumen drücken glück" },
      { e: "🤘", k: "rock metal" },
      { e: "🤙", k: "shaka anrufen chillig" },
      { e: "👈", k: "links zeigen" },
      { e: "👉", k: "rechts zeigen" },
      { e: "👆", k: "oben zeigen" },
      { e: "👇", k: "unten zeigen" },
      { e: "👎", k: "daumen runter schlecht" },
      { e: "✊", k: "faust" },
      { e: "👊", k: "faustschlag bro" },
      { e: "💪", k: "muskel stark kraft" },
      { e: "🧠", k: "gehirn idee" },
      { e: "🫡", k: "salutieren jawoll" },
    ],
  },
  {
    id: "objects",
    label: "Technik & Alltag",
    icon: "💻",
    items: [
      { e: "💻", k: "laptop computer pc" },
      { e: "🖥️", k: "desktop monitor" },
      { e: "📱", k: "handy smartphone" },
      { e: "⌨️", k: "tastatur" },
      { e: "🔧", k: "schraubenschlüssel werkzeug" },
      { e: "🔨", k: "hammer" },
      { e: "⚙️", k: "zahnrad einstellungen" },
      { e: "🔌", k: "stecker strom" },
      { e: "📡", k: "wlan antenne netzwerk" },
      { e: "📷", k: "kamera foto bild" },
      { e: "🎵", k: "musik note" },
      { e: "🎮", k: "gaming controller spiel" },
      { e: "🏎️", k: "rennauto kart schnell" },
      { e: "🏍️", k: "motorrad bike" },
      { e: "🚗", k: "auto" },
      { e: "📦", k: "paket lieferung" },
      { e: "📌", k: "pin wichtig" },
      { e: "📅", k: "kalender termin" },
      { e: "🔒", k: "schloss sicher privat" },
      { e: "💡", k: "idee glühbirne" },
    ],
  },
  {
    id: "food",
    label: "Essen & Natur",
    icon: "🍕",
    items: [
      { e: "☕", k: "kaffee pause" },
      { e: "🍺", k: "bier prost" },
      { e: "🍻", k: "anstoßen bier prost" },
      { e: "🍕", k: "pizza essen" },
      { e: "🍔", k: "burger" },
      { e: "🍟", k: "pommes" },
      { e: "🌮", k: "taco" },
      { e: "🍰", k: "kuchen torte" },
      { e: "🍫", k: "schokolade" },
      { e: "🍎", k: "apfel" },
      { e: "🐶", k: "hund" },
      { e: "🐱", k: "katze" },
      { e: "🐴", k: "pferd" },
      { e: "🌲", k: "wald baum tanne" },
      { e: "☀️", k: "sonne wetter" },
      { e: "🌧️", k: "regen wetter" },
      { e: "⚡", k: "blitz energie schnell" },
      { e: "❄️", k: "schnee kalt" },
    ],
  },
  {
    id: "symbols",
    label: "Symbole",
    icon: "⚠️",
    items: [
      { e: "❗", k: "ausrufezeichen wichtig" },
      { e: "❓", k: "fragezeichen frage" },
      { e: "⚠️", k: "warnung achtung" },
      { e: "❌", k: "kreuz nein fehler" },
      { e: "⭕", k: "kreis" },
      { e: "🟢", k: "grün online" },
      { e: "🟡", k: "gelb abwesend" },
      { e: "🔴", k: "rot stopp offline" },
      { e: "🔵", k: "blau" },
      { e: "⭐", k: "stern favorit" },
      { e: "🏆", k: "pokal sieger gewinner" },
      { e: "🎯", k: "ziel volltreffer" },
      { e: "🔔", k: "glocke benachrichtigung" },
      { e: "💬", k: "sprechblase chat" },
      { e: "🆕", k: "neu" },
      { e: "🆘", k: "hilfe sos" },
    ],
  },
];

export default function EmojiPicker({
  customEmojis = [],
  currentUser = null,
  mode = "message", // "message" -> inserts :shortcode:, "reaction" -> emits custom:<id>
  onSelect,
  onCreateCustomEmoji,
  onDeleteCustomEmoji,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState(customEmojis.length > 0 ? "custom" : "frequent");
  const [query, setQuery] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [emojiName, setEmojiName] = useState("");
  const [emojiFile, setEmojiFile] = useState(null);
  const [emojiPreview, setEmojiPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState("");

  const fileRef = useRef(null);

  const q = query.trim().toLowerCase();

  const filteredCustom = useMemo(() => {
    if (!q) return customEmojis;
    return customEmojis.filter(
      (ce) =>
        ce.shortcode.toLowerCase().includes(q) ||
        ce.name.toLowerCase().includes(q)
    );
  }, [customEmojis, q]);

  const filteredStandard = useMemo(() => {
    if (!q) {
      const cat = EMOJI_CATEGORIES.find((c) => c.id === activeTab);
      return cat && !cat.isCustom ? cat.items : [];
    }
    const seen = new Set();
    const res = [];
    for (const cat of EMOJI_CATEGORIES) {
      if (cat.isCustom) continue;
      for (const item of cat.items) {
        if (!seen.has(item.e) && (item.k.includes(q) || item.e.includes(q))) {
          seen.add(item.e);
          res.push(item);
        }
      }
    }
    return res;
  }, [activeTab, q]);

  function pickCustom(ce) {
    const val = mode === "reaction" ? `custom:${ce.id}` : `:${ce.shortcode}: `;
    onSelect(val);
    if (onClose) onClose();
  }

  function pickStandard(e) {
    onSelect(e);
    if (onClose) onClose();
  }

  function handleFileChoose(file) {
    if (!file) return;
    setUploadErr("");
    if (!file.type.startsWith("image/")) {
      setUploadErr("Nur PNG, JPG, GIF oder WEBP erlaubt.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadErr("Maximal 2 MB pro Emoji.");
      return;
    }
    if (emojiPreview) URL.revokeObjectURL(emojiPreview);
    setEmojiFile(file);
    setEmojiPreview(URL.createObjectURL(file));
    if (!emojiName.trim()) {
      const base = (file.name || "emoji").replace(/\.[^.]+$/, "").slice(0, 20);
      setEmojiName(base);
    }
  }

  async function handleUploadSubmit(e) {
    e.preventDefault();
    if (!emojiFile || !emojiName.trim() || !onCreateCustomEmoji) return;
    setUploading(true);
    setUploadErr("");
    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: {
          "Content-Type": emojiFile.type,
          "X-Upload-Kind": "emoji",
          "X-File-Name": encodeURIComponent(emojiFile.name || "emoji.png"),
        },
        body: emojiFile,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload fehlgeschlagen.");

      onCreateCustomEmoji(
        { name: emojiName.trim(), url: data.url, filename: data.filename },
        (ack) => {
          setUploading(false);
          if (ack?.error) {
            setUploadErr(ack.error);
          } else {
            if (emojiPreview) URL.revokeObjectURL(emojiPreview);
            setEmojiName("");
            setEmojiFile(null);
            setEmojiPreview("");
            setShowUpload(false);
            setActiveTab("custom");
          }
        }
      );
    } catch (err) {
      setUploadErr(err.message || "Fehler beim Hochladen.");
      setUploading(false);
    }
  }

  return (
    <div
      className="w-72 sm:w-80 bg-discord-darker border border-discord-divider rounded-xl shadow-2xl overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search + Upload Toggle */}
      <div className="p-2.5 border-b border-discord-divider flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-discord-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Emoji suchen..."
            className="w-full bg-discord-darkest text-xs sm:text-sm text-discord-text placeholder-discord-muted pl-8 pr-3 py-1.5 rounded-md outline-none focus:ring-1 focus:ring-discord-blurple"
            autoFocus
          />
        </div>
        {onCreateCustomEmoji && (
          <button
            type="button"
            onClick={() => {
              setShowUpload((prev) => !prev);
              setActiveTab("custom");
            }}
            title="Eigenes Emoji hochladen"
            className={`p-1.5 rounded-md transition shrink-0 ${
              showUpload
                ? "bg-discord-blurple text-white"
                : "bg-discord-darkest text-discord-muted hover:text-white"
            }`}
          >
            {showUpload ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Inline Custom Emoji Upload Drawer */}
      {showUpload && onCreateCustomEmoji && (
        <form
          onSubmit={handleUploadSubmit}
          className="p-3 bg-discord-darkest/80 border-b border-discord-divider space-y-2.5"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Eigenes Emoji hochladen (PNG / GIF / WEBP)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-11 h-11 rounded-lg bg-discord-darker border border-dashed border-discord-divider hover:border-discord-blurple flex items-center justify-center shrink-0 overflow-hidden transition"
              title="Bilddatei auswählen"
            >
              {emojiPreview ? (
                <img src={emojiPreview} alt="Vorschau" className="w-9 h-9 object-contain" />
              ) : (
                <Upload className="w-4 h-4 text-discord-muted" />
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileChoose(e.target.files[0]);
              }}
            />
            <input
              type="text"
              value={emojiName}
              onChange={(e) => setEmojiName(e.target.value)}
              placeholder="Name (z.B. kaffee_pro)"
              maxLength={24}
              className="flex-1 bg-discord-darker text-white text-xs px-2.5 py-2 rounded-lg border border-discord-divider outline-none focus:border-discord-blurple"
            />
          </div>

          {uploadErr && <div className="text-[11px] text-red-300">{uploadErr}</div>}

          <button
            type="submit"
            disabled={uploading || !emojiFile || emojiName.trim().length < 2}
            className="w-full py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Lade hoch...</span>
              </>
            ) : (
              <span>Für alle im Chat hinzufügen</span>
            )}
          </button>
        </form>
      )}

      {/* Category Tabs */}
      {!q && (
        <div className="flex items-center justify-between px-1.5 py-1.5 bg-discord-darkest/60 border-b border-discord-divider">
          {EMOJI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTab(cat.id)}
              title={cat.label}
              className={`px-1.5 py-1 rounded text-sm transition ${
                activeTab === cat.id
                  ? "bg-discord-active scale-105"
                  : "opacity-70 hover:opacity-100 hover:bg-discord-hover"
              }`}
            >
              {cat.icon}
            </button>
          ))}
        </div>
      )}

      {/* Emoji Grid */}
      <div className="p-2.5 h-56 overflow-y-auto space-y-3">
        {/* Custom Emojis Section */}
        {(activeTab === "custom" || (q && filteredCustom.length > 0)) && (
          <div>
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-discord-muted">
                Eigene Server-Emojis ({filteredCustom.length})
              </span>
              {onCreateCustomEmoji && !showUpload && (
                <button
                  type="button"
                  onClick={() => setShowUpload(true)}
                  className="text-[11px] text-discord-blurple hover:underline font-medium"
                >
                  + Hochladen
                </button>
              )}
            </div>

            {filteredCustom.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <div className="text-xs text-discord-muted">
                  Noch keine eigenen Emojis hochgeladen.
                </div>
                {onCreateCustomEmoji && (
                  <button
                    type="button"
                    onClick={() => setShowUpload(true)}
                    className="px-3 py-1.5 rounded-lg bg-discord-blurple hover:bg-discord-blurpleHover text-white text-xs font-semibold transition"
                  >
                    Erstes Emoji hochladen
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-6 gap-1.5">
                {filteredCustom.map((ce) => {
                  const canDel =
                    onDeleteCustomEmoji &&
                    (currentUser?.isAdmin || ce.uploadedByUserId === currentUser?.userId);
                  return (
                    <div key={ce.id} className="relative group">
                      <button
                        type="button"
                        onClick={() => pickCustom(ce)}
                        title={`:${ce.shortcode}: (von ${ce.uploadedBy})`}
                        className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-discord-active transition active:scale-90 p-1"
                      >
                        <img
                          src={ce.url}
                          alt={`:${ce.shortcode}:`}
                          className="w-8 h-8 object-contain"
                        />
                      </button>
                      {canDel && (
                        <button
                          type="button"
                          title="Emoji löschen"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Emoji :${ce.shortcode}: löschen?`)) {
                              onDeleteCustomEmoji(ce.id);
                            }
                          }}
                          className="hidden group-hover:flex absolute -top-1 -right-1 w-4 h-4 rounded-full bg-discord-red text-white items-center justify-center shadow"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Standard Unicode Emojis Section */}
        {(activeTab !== "custom" || q) && (
          <div>
            {!q && (
              <div className="text-[11px] font-semibold uppercase tracking-wider text-discord-muted px-1 mb-1.5">
                {EMOJI_CATEGORIES.find((c) => c.id === activeTab)?.label}
              </div>
            )}
            {filteredStandard.length === 0 && (!q || filteredCustom.length === 0) ? (
              <div className="h-32 flex items-center justify-center text-xs text-discord-muted">
                Kein Emoji gefunden
              </div>
            ) : (
              <div className="grid grid-cols-8 gap-1">
                {filteredStandard.map((item) => (
                  <button
                    key={item.e}
                    type="button"
                    onClick={() => pickStandard(item.e)}
                    className="w-8 h-8 flex items-center justify-center text-xl rounded hover:bg-discord-active transition active:scale-90"
                  >
                    {item.e}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
