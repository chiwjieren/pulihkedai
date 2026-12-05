import type { Evidence, Lang } from "@/core/types";
import { tr } from "@/lib/web-i18n";

/** Thumbnails of the frames an item was seen in. Same N as "Frame N" shown to the model and in the PDF. */
export function FrameThumbs({ frames, evidence, lang }: { frames: number[]; evidence: Evidence[]; lang: Lang }) {
  if (!frames.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {frames.map((n) => {
        const ev = evidence.find((e) => e.kind === "frame" && e.frameIndex === n);
        return (
          <li key={n}>
            {ev?.url ? (
              <a
                href={ev.url}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-lg ring-1 ring-foreground/10"
                aria-label={`${tr(lang, "review.frame")} ${n}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- signed Supabase URLs */}
                <img src={ev.url} alt="" className="size-12 object-cover" />
                <span className="block bg-muted px-1 text-center text-[10px] leading-4 text-muted-foreground">
                  {tr(lang, "review.frame")} {n}
                </span>
              </a>
            ) : (
              <span className="inline-block rounded-lg bg-muted px-2 py-1 text-xs text-muted-foreground">
                {tr(lang, "review.frame")} {n}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
