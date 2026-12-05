"use client";

import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { AID_TEXT, SCHEME_NAMES, SCHEME_SOURCE_NOTES, SCHEME_SOURCE_NOTES_L, SCHEME_STATUS, tr } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";
import type { AidMatch, Eligibility, Lang } from "@/core/types";

// Status pills: likely = green, maybe = amber, not eligible = grey (BUILD-SPEC §12).
export const ELIGIBILITY_STYLE: Record<Eligibility, string> = {
  likely: "border-transparent bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  maybe: "border-transparent bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  not_eligible: "border-transparent bg-muted text-muted-foreground",
};

export function EligibilityPill({ value, lang }: { value: Eligibility; lang: Lang }) {
  return (
    <Badge variant="outline" className={cn("shrink-0", ELIGIBILITY_STYLE[value])}>
      {tr(lang, `elig.${value}`)}
    </Badge>
  );
}

/** Aid cards. `statusFlag` is the scheme's hand-checked status, shown verbatim (BUILD-SPEC §0.3). */
export function AidCards({ aid, lang }: { aid: AidMatch[]; lang: Lang }) {
  return (
    <ul className="space-y-3">
      {aid.map((a) => {
        const name = SCHEME_NAMES[a.schemeId]?.[lang] ?? a.schemeId;
        // Prefer keyed text so the language toggle applies; fall back to the stored string for older reports.
        const reason = (a.reasonKey && AID_TEXT[a.reasonKey]?.[lang]) || a.reason;
        const status = SCHEME_STATUS[a.schemeId]?.[lang] ?? a.statusFlag;
        const docs = a.missingDocs.map((d, i) => {
          const k = a.missingDocKeys?.[i];
          return (k && AID_TEXT[k]?.[lang]) || d;
        });
        const note = SCHEME_SOURCE_NOTES_L[a.schemeId]?.[lang] ?? SCHEME_SOURCE_NOTES[a.schemeId];
        return (
          <li key={a.schemeId}>
            <Card className={cn(a.eligibility === "not_eligible" && "bg-muted/40")}>
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-medium leading-snug">{name}</h3>
                  <EligibilityPill value={a.eligibility} lang={lang} />
                </div>

                <p className="text-sm">{reason}</p>

                {a.estAmountRm != null && a.eligibility !== "not_eligible" && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{tr(lang, "aid.estimate")}: </span>
                    <span className="font-medium">RM{Math.round(a.estAmountRm).toLocaleString("en-MY")}</span>
                  </p>
                )}

                <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm">
                  <span className="font-medium">{tr(lang, "aid.status")}: </span>
                  {status}
                </p>

                {docs.length > 0 && (
                  <div className="text-sm">
                    <p className="font-medium">{tr(lang, "aid.docs")}</p>
                    <ul className="list-disc pl-5 text-muted-foreground">
                      {docs.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  {tr(lang, "aid.source")}:{" "}
                  {a.sourceUrl ? (
                    <a
                      href={a.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline underline-offset-2"
                    >
                      {note ?? tr(lang, "aid.openSource")}
                      <ExternalLink className="size-3" aria-hidden />
                    </a>
                  ) : (
                    (note ?? "—")
                  )}
                </p>
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
