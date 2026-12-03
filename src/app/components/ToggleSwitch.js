"use client";

export default function ToggleSwitch({
  checked = false,
  onChange,
  disabled = false,
  activeColor = "bg-discord-blurple",
  ariaLabel = "Umschalten",
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled && onChange) onChange(!checked);
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center justify-start rounded-full p-0 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-discord-blurple/60 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? activeColor : "bg-discord-active"
      }`}
    >
      <span
        className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}
