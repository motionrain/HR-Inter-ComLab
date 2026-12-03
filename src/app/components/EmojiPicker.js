"use client";

import { useState, useMemo } from "react";
import { Search } from "lucide-react";

const EMOJI_CATEGORIES = [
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

export default function EmojiPicker({ onSelect, onClose }) {
  const [activeTab, setActiveTab] = useState("frequent");
  const [query, setQuery] = useState("");

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const cat = EMOJI_CATEGORIES.find((c) => c.id === activeTab);
      return cat ? cat.items : [];
    }
    const seen = new Set();
    const res = [];
    for (const cat of EMOJI_CATEGORIES) {
      for (const item of cat.items) {
        if (!seen.has(item.e) && (item.k.includes(q) || item.e.includes(q))) {
          seen.add(item.e);
          res.push(item);
        }
      }
    }
    return res;
  }, [activeTab, query]);

  return (
    <div
      className="w-72 sm:w-80 bg-discord-darker border border-discord-divider rounded-xl shadow-2xl overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search */}
      <div className="p-2.5 border-b border-discord-divider">
        <div className="relative">
          <Search className="w-4 h-4 text-discord-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Emoji suchen (z.B. lachen, kaffee)..."
            className="w-full bg-discord-darkest text-sm text-discord-text placeholder-discord-muted pl-8 pr-3 py-1.5 rounded-md outline-none focus:ring-1 focus:ring-discord-blurple"
            autoFocus
          />
        </div>
      </div>

      {/* Tabs */}
      {!query.trim() && (
        <div className="flex items-center justify-between px-2 py-1.5 bg-discord-darkest/60 border-b border-discord-divider">
          {EMOJI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTab(cat.id)}
              title={cat.label}
              className={`px-2 py-1 rounded text-base transition ${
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

      {/* Grid */}
      <div className="p-2 h-56 overflow-y-auto">
        {!query.trim() && (
          <div className="text-[11px] font-semibold uppercase tracking-wider text-discord-muted px-1 mb-1.5">
            {EMOJI_CATEGORIES.find((c) => c.id === activeTab)?.label}
          </div>
        )}
        {filteredItems.length === 0 ? (
          <div className="h-40 flex items-center justify-center text-xs text-discord-muted">
            Kein Emoji gefunden
          </div>
        ) : (
          <div className="grid grid-cols-8 gap-1">
            {filteredItems.map((item) => (
              <button
                key={item.e}
                type="button"
                onClick={() => {
                  onSelect(item.e);
                  if (onClose) onClose();
                }}
                className="w-8 h-8 flex items-center justify-center text-xl rounded hover:bg-discord-active transition active:scale-90"
              >
                {item.e}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
