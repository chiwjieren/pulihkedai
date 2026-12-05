"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { LANGS, type Lang } from "@/core/types";

const SHORT: Record<Lang, string> = { ms: "BM", en: "EN", zh: "中文" };
const NAME: Record<Lang, string> = { ms: "Bahasa Melayu", en: "English", zh: "中文" };

/** BM / EN / 中文 switch. Controlled: the page owns the language. Also keeps <html lang> in step. */
export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <div role="group" aria-label="Language / Bahasa / 语言" className="inline-flex rounded-4xl border bg-card p-0.5">
      {LANGS.map((l) => (
        <Button
          key={l}
          type="button"
          size="sm"
          variant={l === lang ? "default" : "ghost"}
          className="h-10 min-w-11 px-3"
          lang={l}
          aria-pressed={l === lang}
          aria-label={`${SHORT[l]} · ${NAME[l]}`}
          onClick={() => onChange(l)}
        >
          {SHORT[l]}
        </Button>
      ))}
    </div>
  );
}
