"use client";

import React from "react";

interface DesktopButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "success" | "danger" | "warning" | "indigo";
  hotkey?: string;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<DesktopButtonProps["variant"]>, string> = {
  default:
    "bg-gradient-to-b from-white to-[#e6ecf5] hover:from-[#f7faff] hover:to-[#d9e4f2] text-slate-800 border-[#9fb2ca]",
  primary:
    "bg-gradient-to-b from-[#2b74cc] to-[#1b549c] hover:from-[#3682dd] hover:to-[#1e5ead] text-white border-[#144078]",
  success:
    "bg-gradient-to-b from-[#16a34a] to-[#15803d] hover:from-[#22c55e] hover:to-[#16a34a] text-white border-[#14532d]",
  danger:
    "bg-gradient-to-b from-[#ef4444] to-[#b91c1c] hover:from-[#f87171] hover:to-[#dc2626] text-white border-[#7f1d1d]",
  warning:
    "bg-gradient-to-b from-[#f59e0b] to-[#d97706] hover:from-[#fbbf24] hover:to-[#f59e0b] text-white border-[#92400e]",
  indigo:
    "bg-gradient-to-b from-[#4f46e5] to-[#3730a3] hover:from-[#6366f1] hover:to-[#4338ca] text-white border-[#312e81]",
};

/**
 * Modernized Win32/Fluent command button matching TABAS F-key footer strips.
 */
export function DesktopButton({
  variant = "default",
  hotkey,
  icon,
  children,
  className = "",
  type = "button",
  ...rest
}: DesktopButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[4px] border text-[12px] font-semibold shadow-sm active:translate-y-[0.5px] disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
      {hotkey && (
        <span
          className={`px-1 py-0.2 rounded-[2px] text-[10px] font-mono font-bold ${
            variant === "default"
              ? "bg-[#dbe4f0] text-[#174a8c] border border-[#b6c6db]"
              : "bg-black/20 text-white"
          }`}
        >
          {hotkey}
        </span>
      )}
    </button>
  );
}
