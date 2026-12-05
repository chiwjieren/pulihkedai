"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { tr } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";
import type { Lang } from "@/core/types";

/**
 * "Back" that returns to wherever the visitor came from (wizard, officer list/map…) when that was inside this app,
 * and otherwise falls back to `fallbackHref` (e.g. a report link opened from WhatsApp). Plus a Home link.
 */
export function BackBar({ lang, fallbackHref = "/" }: { lang: Lang; fallbackHref?: string }) {
  const router = useRouter();

  function goBack() {
    let fromApp = false;
    try {
      fromApp = !!document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1;
    } catch {}
    if (fromApp) router.back();
    else router.push(fallbackHref);
  }

  const btn = cn(buttonVariants({ variant: "outline", size: "sm" }), "h-10 gap-1.5");
  return (
    <nav className="flex items-center gap-2" aria-label="Navigation">
      <button type="button" className={btn} onClick={goBack}>
        <ArrowLeft className="size-4" aria-hidden /> {tr(lang, "nav.back")}
      </button>
      <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-10 gap-1.5")}>
        <Home className="size-4" aria-hidden /> {tr(lang, "nav.home")}
      </Link>
    </nav>
  );
}
