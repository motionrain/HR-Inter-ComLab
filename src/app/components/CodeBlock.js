"use client";

import { useState, useMemo } from "react";
import { Copy, Check, Code2, ChevronDown, ChevronUp } from "lucide-react";

const KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while", "do",
  "switch", "case", "break", "continue", "default", "try", "catch", "finally", "throw",
  "new", "class", "extends", "super", "this", "import", "export", "from", "as",
  "async", "await", "typeof", "instanceof", "in", "of", "void", "delete",
  "true", "false", "null", "undefined", "NaN",
  "def", "elif", "lambda", "pass", "yield", "with", "None", "True", "False", "and", "or", "not", "is",
  "public", "private", "protected", "static", "final", "int", "float", "double", "boolean", "string",
  "struct", "enum", "interface", "type", "namespace", "package", "using", "include",
  "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE",
  "CREATE", "TABLE", "ALTER", "DROP", "JOIN", "LEFT", "RIGHT", "INNER", "ON", "GROUP", "BY", "ORDER", "LIMIT",
  "select", "from", "where", "insert", "into", "values", "update", "set", "delete",
  "create", "table", "join", "order", "limit",
  "echo", "fi", "then", "elif", "done", "esac", "sudo", "exit", "export", "local",
]);

async function copyCodeFallback(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

function highlightLine(line) {
  if (!line) return "\u00A0";
  // Simple, fast, safe zero-dependency tokenizer (comments, strings, numbers, keywords)
  const tokenRx =
    /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  const nodes = [];
  let lastIdx = 0;
  let match;
  let key = 0;

  while ((match = tokenRx.exec(line)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(<span key={key++}>{line.slice(lastIdx, match.index)}</span>);
    }
    const tok = match[0];
    let cls = "";
    if (tok.startsWith("//") || tok.startsWith("#")) {
      cls = "text-emerald-400/75 italic";
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) {
      cls = "text-amber-300";
    } else if (/^\d/.test(tok)) {
      cls = "text-sky-300";
    } else if (KEYWORDS.has(tok)) {
      cls = "text-indigo-300 font-semibold";
    }

    if (cls) {
      nodes.push(
        <span key={key++} className={cls}>
          {tok}
        </span>
      );
    } else {
      nodes.push(<span key={key++}>{tok}</span>);
    }
    lastIdx = tokenRx.lastIndex;
  }

  if (lastIdx < line.length) {
    nodes.push(<span key={key++}>{line.slice(lastIdx)}</span>);
  }
  return nodes;
}

export default function CodeBlock({ code = "", language = "" }) {
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => String(code || "").replace(/\r\n/g, "\n").split("\n"), [code]);
  const isLong = lines.length > 26;
  const [expanded, setExpanded] = useState(!isLong);

  const visibleLines = expanded ? lines : lines.slice(0, 20);
  const langLabel = (language || "code").toLowerCase();

  async function handleCopy() {
    const ok = await copyCodeFallback(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="my-2 rounded-xl overflow-hidden border border-discord-divider bg-[#18191c] shadow-md max-w-full">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1e1f22] border-b border-discord-divider/80 text-[11px] select-none">
        <div className="flex items-center gap-2 text-discord-muted">
          <Code2 className="w-3.5 h-3.5 text-indigo-400" />
          <span className="font-mono font-semibold uppercase tracking-wider text-discord-text">
            {langLabel}
          </span>
          <span className="text-discord-muted/70">
            · {lines.length} {lines.length === 1 ? "Zeile" : "Zeilen"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="px-2 py-0.5 rounded bg-discord-darker hover:bg-discord-active text-discord-muted hover:text-white flex items-center gap-1 transition"
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-3 h-3" />
                  <span>Einklappen</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3" />
                  <span>Alle {lines.length} Zeilen</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className={`px-2 py-0.5 rounded flex items-center gap-1 font-medium transition ${
              copied
                ? "bg-discord-green text-white"
                : "bg-discord-darker hover:bg-discord-active text-discord-text"
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3 h-3" />
                <span>Kopiert</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Kopieren</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code Lines */}
      <div className="overflow-x-auto p-3 text-xs sm:text-[13px] font-mono leading-relaxed text-[#e6edf3]">
        <table className="w-full border-collapse">
          <tbody>
            {visibleLines.map((line, i) => (
              <tr key={i} className="hover:bg-white/[0.03]">
                <td className="pr-3 text-right select-none text-discord-muted/45 align-top w-8 text-[11px]">
                  {i + 1}
                </td>
                <td className="whitespace-pre align-top">{highlightLine(line)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {!expanded && isLong && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="mt-2 w-full py-1.5 rounded-lg bg-discord-darker/80 hover:bg-discord-active text-discord-text text-xs font-sans font-medium transition"
          >
            + {lines.length - visibleLines.length} weitere Zeilen anzeigen
          </button>
        )}
      </div>
    </div>
  );
}
