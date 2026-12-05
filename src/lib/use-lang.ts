"use client";
// Global UI-language preference (S5). Stored in localStorage; read through useSyncExternalStore so SSR output
// (fallback language) matches the first client render and then switches without a hydration error.
import { useCallback, useSyncExternalStore } from "react";
import { LANGS, type Lang } from "@/core/types";

const KEY = "pk-lang";
const listeners = new Set<() => void>();

const read = (): Lang | null => {
  try {
    const v = localStorage.getItem(KEY);
    return LANGS.includes(v as Lang) ? (v as Lang) : null;
  } catch {
    return null; // storage blocked (private mode) — fall back to the default
  }
};

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l); // other tabs
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

export function setStoredLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** `fallback` is used until the user picks a language (landing/wizard: "ms", officer: "en"). */
export function useLang(fallback: Lang = "ms"): [Lang, (l: Lang) => void] {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  return [stored ?? fallback, useCallback((l: Lang) => setStoredLang(l), [])];
}
