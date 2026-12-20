"use client";

import React from "react";

interface MdiWindowProps {
  title: string;
  subtitle?: string;
  hotkeyHint?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Maximized edge-to-edge TABAS Desktop MDI Child Form
 * (matched to Screenshot 3: centered bold navy uppercase title + neutral gray #f2f3f5 workspace).
 */
export function MdiWindow({
  title,
  footer,
  children,
}: MdiWindowProps) {
  return (
    <div className="w-full h-full flex flex-col bg-[#f2f3f5] overflow-hidden">
      {/* Classic Centered Bold Navy Form Heading */}
      <div className="no-print py-1.5 px-4 bg-[#f2f3f5] border-b border-[#c6ccd6] text-center shrink-0">
        <h1 className="text-[19px] font-extrabold text-[#162259] uppercase tracking-wide leading-tight">
          {title}
        </h1>
      </div>

      {/* Full-Width Form Body */}
      <div className="flex-1 min-h-0 flex flex-col gap-2 p-2 overflow-hidden">
        {children}
      </div>

      {/* Classic Bottom Action Bar */}
      {footer && (
        <div className="no-print px-3 py-1.5 bg-[#e9ebee] border-t border-[#bcc2cc] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {footer}
        </div>
      )}
    </div>
  );
}
