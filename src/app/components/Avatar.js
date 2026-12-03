"use client";

export const PRESENCE_META = {
  online: {
    label: "Online",
    dotClass: "bg-discord-green",
    textClass: "text-discord-green",
  },
  away: {
    label: "Abwesend",
    dotClass: "bg-amber-400",
    textClass: "text-amber-400",
  },
  busy: {
    label: "Beschäftigt",
    dotClass: "bg-orange-500",
    textClass: "text-orange-400",
  },
  dnd: {
    label: "Nicht stören",
    dotClass: "bg-discord-red",
    textClass: "text-discord-red",
  },
  invisible: {
    label: "Unsichtbar",
    dotClass: "bg-zinc-500",
    textClass: "text-zinc-400",
  },
};

const SIZE_MAP = {
  xs: { box: "w-5 h-5", text: "text-[9px]", dot: "w-2 h-2 border" },
  sm: { box: "w-7 h-7", text: "text-[11px]", dot: "w-2.5 h-2.5 border-2" },
  md: { box: "w-8 h-8", text: "text-xs", dot: "w-2.5 h-2.5 border-2" },
  lg: { box: "w-10 h-10", text: "text-sm", dot: "w-3 h-3 border-2" },
  xl: { box: "w-16 h-16", text: "text-xl", dot: "w-4 h-4 border-[3px]" },
};

export default function Avatar({
  user,
  username,
  color,
  avatarUrl,
  size = "md",
  showPresence = false,
  presence,
  borderColor = "border-discord-darker",
  speaking = false,
  className = "",
}) {
  const displayName = username ?? user?.username ?? "?";
  const bg = color ?? user?.color ?? "#5865f2";
  const imgUrl = avatarUrl !== undefined ? avatarUrl : user?.avatarUrl;
  const presKey = presence ?? user?.presence ?? "online";
  const pres = PRESENCE_META[presKey] || PRESENCE_META.online;
  const s = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <div className={`relative shrink-0 inline-block ${className}`}>
      {imgUrl ? (
        <img
          src={imgUrl}
          alt={displayName}
          className={`${s.box} rounded-full object-cover bg-discord-darkest shadow-sm ${
            speaking ? "ring-2 ring-discord-green ring-offset-2 ring-offset-discord-darker" : ""
          }`}
        />
      ) : (
        <div
          className={`${s.box} rounded-full flex items-center justify-center font-bold text-white shadow-sm select-none ${s.text} ${
            speaking ? "ring-2 ring-discord-green ring-offset-2 ring-offset-discord-darker" : ""
          }`}
          style={{ backgroundColor: bg }}
        >
          {String(displayName || "?").slice(0, 2).toUpperCase()}
        </div>
      )}

      {showPresence && (
        <span
          title={pres.label}
          className={`${s.dot} ${pres.dotClass} ${borderColor} rounded-full absolute -bottom-0.5 -right-0.5 flex items-center justify-center`}
        >
          {presKey === "dnd" && (
            <span className="block w-1.5 h-[2px] bg-discord-darkest rounded-full" />
          )}
        </span>
      )}
    </div>
  );
}
