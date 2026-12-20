"use client";

import { useEffect, useRef } from "react";

export type HotkeyMap = Partial<
  Record<
    | "F1"
    | "F2"
    | "F3"
    | "F4"
    | "F5"
    | "F6"
    | "F7"
    | "F8"
    | "F9"
    | "F10"
    | "F11"
    | "F12"
    | "Escape",
    (e: KeyboardEvent) => void
  >
>;

/**
 * Registers TABAS desktop function-key hotkeys (F1..F12, Escape).
 * Automatically calls preventDefault() for handled keys so browser shortcuts
 * (e.g., F3 find, F5 reload, F7 caret browsing, F10 menu, F12 devtools)
 * do not interrupt familiar TABAS desktop workflows.
 */
export function useHotkeys(handlers: HotkeyMap, enabled = true) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key as keyof HotkeyMap;
      const fn = ref.current[key];
      if (fn) {
        e.preventDefault();
        e.stopPropagation();
        fn(e);
      }
    }

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled]);
}
