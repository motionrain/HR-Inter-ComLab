"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Play, Globe, Film, Music } from "lucide-react";

const CLIENT_PREVIEW_CACHE = new Map();

function parseMediaUrl(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch (_) {
    return null;
  }

  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const pathname = u.pathname;

  // YouTube (watch, youtu.be, shorts, embed)
  let ytId = null;
  if (host === "youtu.be") {
    ytId = pathname.slice(1).split("/")[0];
  } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    if (pathname === "/watch") ytId = u.searchParams.get("v");
    else if (pathname.startsWith("/shorts/")) ytId = pathname.split("/")[2];
    else if (pathname.startsWith("/embed/")) ytId = pathname.split("/")[2];
    else if (pathname.startsWith("/live/")) ytId = pathname.split("/")[2];
  }
  if (ytId && /^[a-zA-Z0-9_-]{6,15}$/.test(ytId)) {
    return {
      kind: "youtube",
      videoId: ytId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1`,
      thumbUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      domain: "YouTube",
    };
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = pathname.match(/\/(?:video\/)?(\d{5,12})/);
    if (m) {
      return {
        kind: "vimeo",
        videoId: m[1],
        embedUrl: `https://player.vimeo.com/video/${m[1]}?autoplay=1`,
        domain: "Vimeo",
      };
    }
  }

  // Direct media files by extension
  const lowerPath = pathname.toLowerCase();
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(lowerPath)) {
    return { kind: "direct-video", domain: host };
  }
  if (/\.(mp3|wav|ogg|m4a|flac)$/.test(lowerPath)) {
    return { kind: "direct-audio", domain: host };
  }
  if (/\.(png|jpe?g|gif|webp|avif)$/.test(lowerPath)) {
    return { kind: "direct-image", domain: host };
  }

  return { kind: "webpage", domain: host };
}

export default function LinkPreviewCard({ url }) {
  const parsed = parseMediaUrl(url);
  const [playing, setPlaying] = useState(false);
  const [meta, setMeta] = useState(() => CLIENT_PREVIEW_CACHE.get(url) || null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!parsed) return;
    if (parsed.kind === "direct-video" || parsed.kind === "direct-audio" || parsed.kind === "direct-image") {
      return;
    }
    if (CLIENT_PREVIEW_CACHE.has(url)) {
      setMeta(CLIENT_PREVIEW_CACHE.get(url));
      return;
    }

    let cancelled = false;
    fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const val = data || { ok: false };
        CLIENT_PREVIEW_CACHE.set(url, val);
        setMeta(val);
      })
      .catch(() => {
        if (!cancelled) {
          CLIENT_PREVIEW_CACHE.set(url, { ok: false });
          setMeta({ ok: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url, parsed?.kind]);

  if (!parsed) return null;

  // 1. Direct Video Link (.mp4, .webm, ...)
  if (parsed.kind === "direct-video") {
    return (
      <div className="mt-2 max-w-lg rounded-xl overflow-hidden bg-discord-darkest border border-discord-divider shadow-md">
        <div className="px-3 py-1.5 bg-discord-darker/80 border-b border-discord-divider/70 flex items-center justify-between text-[11px] text-discord-muted">
          <span className="flex items-center gap-1.5 truncate">
            <Film className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{parsed.domain}</span>
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 hover:underline flex items-center gap-1 shrink-0 ml-2"
          >
            <span>Öffnen</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <video
          src={url}
          controls
          preload="metadata"
          playsInline
          className="w-full max-h-80 bg-black block"
        />
      </div>
    );
  }

  // 2. Direct Audio Link
  if (parsed.kind === "direct-audio") {
    return (
      <div className="mt-2 max-w-md rounded-xl p-3 bg-discord-darker border border-discord-divider space-y-2">
        <div className="flex items-center justify-between text-xs text-discord-muted">
          <span className="flex items-center gap-1.5 truncate">
            <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{url.split("/").pop() || parsed.domain}</span>
          </span>
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <audio src={url} controls preload="metadata" className="w-full h-9" />
      </div>
    );
  }

  // 3. Direct Image Link
  if (parsed.kind === "direct-image") {
    if (imgFailed) return null;
    return (
      <div className="mt-2">
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block">
          <img
            src={url}
            alt="Bildvorschau"
            onError={() => setImgFailed(true)}
            className="max-w-full sm:max-w-md max-h-72 rounded-xl border border-discord-divider/60 object-contain bg-discord-darkest/50"
            loading="lazy"
          />
        </a>
      </div>
    );
  }

  // 4. YouTube & Vimeo Inline Playable Card
  if (parsed.kind === "youtube" || parsed.kind === "vimeo") {
    const thumb = parsed.thumbUrl || meta?.image;
    const title = meta?.title || (parsed.kind === "youtube" ? "YouTube Video" : "Vimeo Video");

    return (
      <div className="mt-2 max-w-lg rounded-xl overflow-hidden bg-discord-darker border border-discord-divider border-l-4 border-l-red-500 shadow-md">
        <div className="px-3.5 pt-2.5 pb-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-discord-muted">
            <span className="font-semibold text-red-400">{parsed.domain}</span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white flex items-center gap-1"
            >
              <span>Extern öffnen</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm font-semibold text-sky-400 hover:underline mt-0.5 line-clamp-2"
          >
            {title}
          </a>
        </div>

        <div className="relative aspect-video w-full bg-black">
          {playing ? (
            <iframe
              src={parsed.embedUrl}
              title={title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              className="w-full h-full relative group flex items-center justify-center overflow-hidden"
            >
              {thumb && !imgFailed ? (
                <img
                  src={thumb}
                  alt={title}
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300 opacity-90"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full bg-discord-darkest flex items-center justify-center">
                  <Film className="w-12 h-12 text-discord-muted/40" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/30 group-hover:bg-black/15 transition flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-red-600/95 group-hover:bg-red-500 group-hover:scale-110 transition flex items-center justify-center shadow-2xl text-white">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
              </div>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 5. Generic Webpage / LAN Link Preview Card
  if (!meta || !meta.ok) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 max-w-lg flex flex-col sm:flex-row overflow-hidden rounded-xl bg-discord-darker hover:bg-discord-hover/80 border border-discord-divider border-l-4 border-l-discord-blurple shadow-sm transition group"
    >
      <div className="p-3 flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] text-discord-muted">
          <Globe className="w-3 h-3 shrink-0" />
          <span className="truncate">{meta.siteName || meta.domain || parsed.domain}</span>
          <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition shrink-0" />
        </div>
        {meta.title && (
          <div className="text-sm font-semibold text-sky-400 group-hover:underline line-clamp-2">
            {meta.title}
          </div>
        )}
        {meta.description && (
          <p className="text-xs text-discord-muted line-clamp-3 leading-relaxed">
            {meta.description}
          </p>
        )}
      </div>

      {meta.image && !imgFailed && (
        <div className="sm:w-32 sm:shrink-0 bg-discord-darkest flex items-center justify-center overflow-hidden">
          <img
            src={meta.image}
            alt={meta.title || "Vorschau"}
            onError={() => setImgFailed(true)}
            className="w-full h-36 sm:h-full object-cover"
            loading="lazy"
          />
        </div>
      )}
    </a>
  );
}
