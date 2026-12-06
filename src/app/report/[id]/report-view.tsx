"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, Download, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { AidCards } from "@/components/pk/aid-cards";
import { FlagBadges } from "@/components/pk/flag-badges";
import { FrameThumbs } from "@/components/pk/frame-links";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/client";
import { itemValue, lossTotal, rm } from "@/lib/loss";
import { BackBar } from "@/components/pk/back-link";
import { LangToggle } from "@/components/pk/lang-toggle";
import { BUSINESS_NAMES, LOCALE, tr, type WebKey } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";
import type { Evidence, Lang, Report } from "@/core/types";

type Verify = { ok: boolean; at: string } | "error" | null;

const fmtDate = (iso: string | undefined, lang: Lang, withTime = false) =>
  iso
    ? new Date(iso).toLocaleString(LOCALE[lang], {
        dateStyle: "medium",
        ...(withTime ? { timeStyle: "short" } : {}),
      })
    : undefined;

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-6 sm:px-5 sm:py-10">{children}</main>;
}

export function ReportView() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{ report: Report; evidence: Evidence[] } | null>(null);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);

  const load = useCallback(() => {
    api.getReport(id).then(setData, (e: Error) =>
      setError({ notFound: /not found/i.test(e.message), message: e.message }),
    );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const retry = () => {
    setError(null);
    load();
  };

  if (error) {
    // Language isn't known before the report loads — show all three for the not-found case.
    return (
      <Shell>
        <BackBar lang="en" />
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>{error.notFound ? "Laporan tidak dijumpai · Report not found · 找不到报告" : "Tidak dapat memuatkan laporan · Couldn't load the report"}</AlertTitle>
          <AlertDescription>
            {id} — {error.message}
          </AlertDescription>
        </Alert>
        <div className="flex gap-2">
          {!error.notFound && (
            <Button className="h-11" onClick={retry}>
              <RefreshCw className="size-4" /> Retry / Cuba lagi
            </Button>
          )}
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
            PulihKedai
          </Link>
        </div>
      </Shell>
    );
  }

  if (!data) {
    return (
      <Shell>
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-56 w-full" />
      </Shell>
    );
  }

  return <Loaded report={data.report} evidence={data.evidence} />;
}

function Loaded({ report: r, evidence }: { report: Report; evidence: Evidence[] }) {
  // Starts in the report's own language (what the trader chose / the bot link expects); the toggle only switches
  // the page chrome. Aid reasons and flag details are re-localised from their stored i18n keys/values.
  const [lang, setLang] = useState<Lang>(r.lang);
  const t = (k: WebKey, vars?: Record<string, string | number>) => tr(lang, k, vars);
  const [verify, setVerify] = useState<Verify>(null);
  const [verifying, setVerifying] = useState(false);

  const originals = evidence.filter((e) => e.kind !== "frame");
  const frames = evidence.filter((e) => e.kind === "frame");
  const graded = originals.filter((e) => e.trust);
  const total = lossTotal(r.items);

  async function runVerify() {
    setVerifying(true);
    try {
      const v = await api.verify(r.id);
      setVerify({ ok: v.ok, at: v.at });
    } catch {
      setVerify("error");
    } finally {
      setVerifying(false);
    }
  }

  const sealedAt = fmtDate(r.notarization?.at, lang, true);
  const meta = [
    r.profile.businessName,
    r.profile.businessType && BUSINESS_NAMES[r.profile.businessType]?.[lang],
    [r.profile.district, r.profile.state].filter(Boolean).join(", "),
  ].filter(Boolean);

  return (
    <Shell>
      <header className="space-y-2">
        <BackBar lang={lang} />
        <div className="flex items-center justify-between gap-3 pt-2">
          <p className="text-sm font-medium text-primary">{t("rep.title")}</p>
          <LangToggle lang={lang} onChange={setLang} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{r.id}</h1>
          <Badge variant={r.status === "registered" ? "default" : "secondary"}>{t(`status.${r.status}`)}</Badge>
          {r.analyzer === "mock" && <Badge variant="outline">{t("badge.simulated")}</Badge>}
        </div>
        <p className="text-lg font-medium">{r.profile.traderName}</p>
        <p className="text-sm text-muted-foreground">{meta.join(" · ")}</p>
        <p className="text-sm text-muted-foreground">
          {r.profile.floodDate && (
            <>
              {t("rep.floodDate")}: {fmtDate(r.profile.floodDate, lang)} ·{" "}
            </>
          )}
          {t("rep.created")}: {fmtDate(r.createdAt, lang)}
        </p>
      </header>

      {r.analyzer === "mock" && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>{t("badge.simulated")}</AlertTitle>
          <AlertDescription>{t("badge.simulatedNote")}</AlertDescription>
        </Alert>
      )}

      {(r.summary || r.waterLevelCm != null) && (
        <Card>
          <CardHeader>
            <CardTitle>{t("rep.summary")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {r.summary && <p>{r.summary}</p>}
            {r.waterLevelCm != null && (
              <p className="text-sm">
                <span className="text-muted-foreground">{t("review.water")}: </span>
                <span className="font-medium">{r.waterLevelCm} cm</span>
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-baseline justify-between gap-2">
            <span>{t("rep.items")}</span>
            <span className="text-xl tabular-nums">{rm(total)}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {r.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("rep.noItems")}</p>
          ) : (
            <>
              <ul className="space-y-4 md:hidden">
                {r.items.map((i) => (
                  <li key={i.id} className="space-y-2 border-b pb-4 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium leading-snug">{i.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {i.qty} {i.unit} × {rm(i.confirmedUnitRm ?? i.estUnitRm)} ·{" "}
                          {i.condition === "salvageable" ? t("review.salvage") : t(`cond.${i.condition}`)}
                        </p>
                      </div>
                      <p className="shrink-0 font-medium tabular-nums">{rm(itemValue(i))}</p>
                    </div>
                    <FrameThumbs frames={i.evidenceFrames} evidence={evidence} lang={lang} />
                  </li>
                ))}
              </ul>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("review.item")}</TableHead>
                      <TableHead>{t("review.frames")}</TableHead>
                      <TableHead className="text-right">{t("review.qty")}</TableHead>
                      <TableHead className="text-right">{t("review.unitRm")}</TableHead>
                      <TableHead className="text-right">{t("review.value")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {r.items.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell className="whitespace-normal">
                          <p className="font-medium">{i.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {i.condition === "salvageable" ? t("review.salvage") : t(`cond.${i.condition}`)}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <FrameThumbs frames={i.evidenceFrames} evidence={evidence} lang={lang} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {i.qty} {i.unit}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{rm(i.confirmedUnitRm ?? i.estUnitRm)}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{rm(itemValue(i))}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {r.aid.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t("aid.heading")}</h2>
          <AidCards aid={r.aid} lang={lang} />
        </section>
      )}

      {r.flags.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t("rep.flags")}</h2>
          <FlagBadges flags={r.flags} lang={lang} showDetail />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t("rep.evidence")}</h2>
        {graded.length > 0 && (
          <p className="flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4 text-emerald-600" aria-hidden />
            {t("rep.ev.summary", { verified: graded.filter((e) => e.trust === "verified").length, total: graded.length })}
          </p>
        )}
        {originals.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <div className="rounded-2xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("rep.ev.type")}</TableHead>
                  <TableHead>{t("rep.ev.file")}</TableHead>
                  <TableHead className="text-right">{t("rep.ev.size")}</TableHead>
                  <TableHead>{t("rep.ev.trust")}</TableHead>
                  <TableHead>{t("rep.ev.captured")}</TableHead>
                  <TableHead>{t("rep.ev.location")}</TableHead>
                  <TableHead>{t("rep.ev.hash")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {originals.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{t(`media.kind.${e.kind as "photo" | "video" | "voice"}`)}</TableCell>
                    <TableCell className="max-w-40 truncate">{e.storagePath.split("/").pop()}</TableCell>
                    <TableCell className="text-right tabular-nums">{e.sizeKb.toLocaleString("en-MY")} KB</TableCell>
                    <TableCell>
                      <TrustBadge e={e} lang={lang} />
                    </TableCell>
                    <TableCell>{fmtDate(e.capturedAt, lang, true) ?? t("rep.ev.unknown")}</TableCell>
                    <TableCell className="text-xs">
                      {e.gpsLat != null && e.gpsLng != null ? (
                        <a
                          className="underline underline-offset-2"
                          href={`https://www.openstreetmap.org/?mlat=${e.gpsLat}&mlon=${e.gpsLng}#map=17/${e.gpsLat}/${e.gpsLng}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {e.gpsLat.toFixed(4)}, {e.gpsLng.toFixed(4)}
                        </a>
                      ) : (
                        t("rep.ev.unknown")
                      )}
                      {e.distanceKm != null && <div className="text-muted-foreground">{t("rep.ev.km", { km: e.distanceKm })}</div>}
                    </TableCell>
                    <TableCell className="font-mono text-xs" title={e.sha256}>
                      {e.sha256.slice(0, 12)}…
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {frames.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t("rep.frames")}</p>
            <FrameThumbs frames={frames.map((f) => f.frameIndex!).filter(Boolean)} evidence={evidence} lang={lang} />
          </div>
        )}
      </section>

      {r.notarization && (
        <section className="space-y-2 rounded-2xl border bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <ShieldCheck className="size-4 text-primary" aria-hidden />
            {t("rep.sealed", { at: sealedAt ?? "—" })}
            {verify && verify !== "error" && verify.ok && ` — ${t("rep.verifyOk")}`}
          </p>
          {verify && verify !== "error" && !verify.ok && (
            <p className="text-sm font-medium text-destructive" role="alert">
              {t("rep.verifyBad")}
            </p>
          )}
          {verify === "error" && (
            <p className="text-sm text-destructive" role="alert">
              {t("rep.verifyFail")}
            </p>
          )}
          <Button variant="outline" className="h-11" onClick={runVerify} disabled={verifying}>
            {verifying ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {verifying ? t("rep.verifying") : t("rep.verify")}
          </Button>
        </section>
      )}

      <a href={api.pdfUrl(r.id)} download className={cn(buttonVariants({ size: "lg" }), "h-12 w-full sm:w-auto")}>
        <Download className="size-4" /> {t("done.pdf")}
      </a>

      <BackBar lang={lang} />

      <footer className="border-t pt-4 text-xs text-muted-foreground">{t("footer.draft")}</footer>
    </Shell>
  );
}

const TRUST_STYLE = {
  verified: "border-emerald-600/60 text-emerald-700 dark:text-emerald-400",
  partial: "border-amber-500/60 text-amber-700 dark:text-amber-400",
  unverified: "border-destructive/60 text-destructive",
} as const;
const TRUST_DOT = { verified: "🟢", partial: "🟡", unverified: "🔴" } as const;

/** Capture provenance per photo/video: graded from its embedded capture time + GPS (see core/provenance.ts). */
function TrustBadge({ e, lang }: { e: Evidence; lang: Lang }) {
  if (!e.trust) return <span className="text-muted-foreground">—</span>;
  const why = (e.trustReasons ?? []).map((r) => tr(lang, `trust.why.${r}`)).join(", ");
  return (
    <Badge variant="outline" className={cn("h-auto whitespace-normal", TRUST_STYLE[e.trust])} title={why || undefined}>
      <span aria-hidden>{TRUST_DOT[e.trust]}</span> {tr(lang, `trust.${e.trust}`)}
      {(e.captureSource === "site" || e.captureSource === "camera") && (
        <span className="font-normal opacity-80"> · {tr(lang, `trust.src.${e.captureSource}`)}</span>
      )}
      {why && <span className="font-normal opacity-80"> · {why}</span>}
    </Badge>
  );
}
