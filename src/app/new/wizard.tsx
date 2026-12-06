"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Check, Copy, Download, ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AidCards } from "@/components/pk/aid-cards";
import { ItemReview } from "@/components/pk/item-review";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/client";
import { LangToggle } from "@/components/pk/lang-toggle";
import { useLang } from "@/lib/use-lang";
import { LANG_LABELS, tr, type WebKey } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";
import { LANGS, type Evidence, type Lang, type Profile, type Report } from "@/core/types";
import { MediaStep } from "./media-step";
import { ProfileStep } from "./profile-step";

type Step = "language" | "consent" | "profile" | "media" | "analysing" | "review" | "aid" | "register" | "done" | "declined";

// Visible progress. analysing belongs to media→review; register belongs to aid.
const TRACK: { key: WebKey; steps: Step[] }[] = [
  { key: "step.language", steps: ["language"] },
  { key: "step.consent", steps: ["consent", "declined"] },
  { key: "step.profile", steps: ["profile"] },
  { key: "step.media", steps: ["media", "analysing"] },
  { key: "step.review", steps: ["review"] },
  { key: "step.aid", steps: ["aid", "register"] },
  { key: "step.done", steps: ["done"] },
];

const ANALYSING_STEPS: WebKey[] = ["analysing.s1", "analysing.s2", "analysing.s3", "analysing.s4"];

// The unfinished report on this device, so a trader can close the page and continue later
// (reports are often made days after the flood, a few photos at a time).
const DRAFT_KEY = "pk.draft";
const forgetDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
};

export function Wizard() {
  const [step, setStep] = useState<Step>("language");
  const [lang, setStoredLang] = useLang("ms");
  const [report, setReport] = useState<Report | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [busy, setBusy] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [registerConsent, setRegisterConsent] = useState(false);
  const [draft, setDraft] = useState<Report | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const t = (k: WebKey, vars?: Record<string, string | number>) => tr(lang, k, vars);
  const current = TRACK.findIndex((s) => s.steps.includes(step));

  // Move focus to the new step's heading so keyboard / screen-reader users aren't left behind.
  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  // Offer to continue a saved, not-yet-registered draft.
  useEffect(() => {
    let id: string | null = null;
    try {
      id = localStorage.getItem(DRAFT_KEY);
    } catch {}
    if (!id) return;
    api
      .getReport(id)
      .then(({ report: r }) => (r.status === "registered" ? forgetDraft() : setDraft(r)))
      .catch(forgetDraft);
  }, []);

  async function resumeDraft() {
    if (!draft) return;
    setBusy(true);
    try {
      const full = await api.getReport(draft.id);
      setStoredLang(full.report.lang);
      setReport(full.report);
      setEvidence(full.evidence);
      setStep(full.report.items.length ? "review" : full.report.profile.traderName ? "media" : "profile");
    } catch (e) {
      forgetDraft();
      setDraft(null);
      toast.error((e as Error).message || t("err.generic"));
    } finally {
      setBusy(false);
    }
  }

  function chooseLang(l: Lang) {
    setStoredLang(l);
    setStep("consent");
  }

  // Toggle mid-wizard: switch the UI immediately and tell the server, so aid reasons and the PDF follow.
  // Sending the profile with it makes the PATCH route re-run aid matching in the new language.
  function switchLang(l: Lang) {
    setStoredLang(l);
    if (!report || l === report.lang) return;
    setReport({ ...report, lang: l });
    api
      .patchReport(report.id, report.items.length ? { lang: l, profile: report.profile } : { lang: l })
      .then((r) => setReport((cur) => (cur ? { ...cur, lang: l, aid: r.aid } : cur)))
      .catch(() => toast.error(tr(l, "err.generic")));
  }

  async function agree() {
    if (report) return setStep("profile"); // came back from the profile step
    setBusy(true);
    try {
      // NB: this consent is only the gate to collecting data. The register consent (PATCH consent / POST register)
      // is a separate action later — never send it here or the report would count as consented for the register.
      const created = await api.createReport(lang);
      try {
        localStorage.setItem(DRAFT_KEY, created.id);
      } catch {}
      setReport(created);
      setStep("profile");
    } catch (e) {
      toast.error((e as Error).message || t("err.generic"));
    } finally {
      setBusy(false);
    }
  }

  async function analyse(description: string) {
    if (!report) return;
    setBusy(true);
    setAnalysisError(null);
    setStep("analysing");
    try {
      if (description !== report.description) {
        await api.patchReport(report.id, { description });
        setReport((r) => (r ? { ...r, description } : r));
      }
      await api.analyse(report.id);
      const full = await api.getReport(report.id); // analysis result + signed frame URLs
      setReport(full.report);
      setEvidence(full.evidence);
      setStep("review");
    } catch (e) {
      setAnalysisError((e as Error).message || t("err.generic"));
    } finally {
      setBusy(false);
    }
  }

  async function register() {
    if (!report) return;
    setBusy(true);
    try {
      setReport(await api.register(report.id));
      forgetDraft();
      setStep("done");
    } catch (e) {
      toast.error(`${t("reg.fail")} ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    forgetDraft();
    setDraft(null);
    setReport(null);
    setEvidence([]);
    setRegisterConsent(false);
    setAnalysisError(null);
    setStep("language");
  }

  const back: Partial<Record<Step, Step>> = { consent: "language", profile: "consent", media: "profile" };

  const heading = (key: WebKey) => (
    <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
      {t(key)}
    </h1>
  );

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-6 sm:px-5 sm:py-10">
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-sm font-medium text-primary">
            PulihKedai
          </Link>
          <LangToggle lang={lang} onChange={switchLang} />
        </div>
        {current >= 0 && step !== "declined" && (
          <p className="text-xs text-muted-foreground">{t("wiz.step", { n: current + 1, total: TRACK.length })}</p>
        )}
        <ol className="flex gap-1.5" aria-label={t("wiz.title")}>
          {TRACK.map((s, i) => (
            <li
              key={s.key}
              aria-current={i === current ? "step" : undefined}
              className={cn("h-1.5 flex-1 rounded-full bg-muted", i < current && "bg-primary/60", i === current && "bg-primary")}
              title={t(s.key)}
            />
          ))}
        </ol>
        {back[step] && (
          <Button variant="ghost" size="sm" className="-ml-2 h-11" onClick={() => setStep(back[step]!)}>
            <ArrowLeft className="size-4" /> {t("wiz.back")}
          </Button>
        )}
      </header>

      {step === "language" && (
        <section className="space-y-4">
          {heading("lang.heading")}
          <p className="text-muted-foreground">{t("lang.sub")}</p>
          {draft && (
            <Button size="lg" className="h-14 w-full justify-start px-5 text-base" onClick={resumeDraft} disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t("draft.resume", { id: draft.id })}
            </Button>
          )}
          <div className="grid gap-3">
            {LANGS.map((l) => (
              <Button key={l} variant="outline" size="lg" className="h-14 justify-start px-5 text-base" onClick={() => chooseLang(l)} lang={l}>
                {LANG_LABELS[l]}
              </Button>
            ))}
          </div>
        </section>
      )}

      {step === "consent" && (
        <section className="space-y-4">
          {heading("consent.heading")}
          <p className="rounded-2xl bg-secondary/60 p-4 leading-relaxed">{t("consent.body")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" className="h-12 flex-1" onClick={agree} disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t("consent.agree")}
            </Button>
            <Button size="lg" variant="outline" className="h-12 flex-1" onClick={() => setStep("declined")} disabled={busy}>
              {t("consent.decline")}
            </Button>
          </div>
        </section>
      )}

      {step === "declined" && (
        <section className="space-y-4">
          {heading("consent.decline")}
          <p>{t("consent.declined")}</p>
          <Button size="lg" className="h-12" onClick={restart}>
            {t("consent.restart")}
          </Button>
        </section>
      )}

      {step === "profile" && report && (
        <section className="space-y-4">
          {heading("profile.heading")}
          <ProfileStep
            reportId={report.id}
            lang={lang}
            initial={report.profile.traderName ? report.profile : null}
            onSaved={(p: Profile) => {
              setReport((r) => (r ? { ...r, profile: p } : r));
              setStep("media");
            }}
          />
        </section>
      )}

      {/* Stays mounted (hidden) during analysis so "Back" after an error keeps the list of already-uploaded files. */}
      {(step === "media" || step === "analysing") && report && (
        <section className="space-y-4" hidden={step === "analysing"}>
          {step === "media" && heading("media.heading")}
          <p className="text-muted-foreground">{t("media.sub")}</p>
          {evidence.some((e) => e.kind !== "frame") && (
            <p className="rounded-2xl bg-secondary/60 p-3 text-sm">
              {t("draft.saved", { n: evidence.filter((e) => e.kind !== "frame").length })}
            </p>
          )}
          <MediaStep reportId={report.id} lang={lang} initialDescription={report.description} onSubmit={analyse} busy={busy} />
        </section>
      )}

      {step === "analysing" && <AnalysingStep lang={lang} error={analysisError} headingRef={headingRef} onRetry={() => report && analyse(report.description)} onBack={() => setStep("media")} />}

      {step === "review" && report && (
        <section className="space-y-4">
          {heading("review.heading")}
          {report.analyzer === "mock" && (
            <Alert>
              <AlertTriangle className="size-4" />
              <AlertTitle>{t("badge.simulated")}</AlertTitle>
              <AlertDescription>{t("badge.simulatedNote")}</AlertDescription>
            </Alert>
          )}
          <p className="text-muted-foreground">{t("review.sub")}</p>
          {report.summary && <p className="rounded-2xl bg-secondary/60 p-4">{report.summary}</p>}
          {report.waterLevelCm != null && (
            <p className="text-sm">
              <span className="text-muted-foreground">{t("review.water")}: </span>
              <span className="font-medium">{report.waterLevelCm} cm</span>
            </p>
          )}
          <ItemReview report={report} evidence={evidence} lang={lang} onReport={setReport} onContinue={() => setStep("aid")} />
        </section>
      )}

      {step === "aid" && report && (
        <section className="space-y-4">
          {heading("aid.heading")}
          <p className="text-muted-foreground">{t("aid.sub")}</p>
          <AidCards aid={report.aid} lang={lang} />
          <Button size="lg" className="h-12 w-full" onClick={() => setStep("register")}>
            {t("aid.continue")}
          </Button>
        </section>
      )}

      {step === "register" && report && (
        <section className="space-y-4">
          {heading("reg.heading")}
          <p className="leading-relaxed">{t("reg.body")}</p>
          <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border bg-card p-4 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={registerConsent}
              onChange={(e) => setRegisterConsent(e.target.checked)}
            />
            <span>{t("reg.consent")}</span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" className="h-12 flex-1" disabled={!registerConsent || busy} onClick={register}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t("reg.yes")}
            </Button>
            <Button size="lg" variant="outline" className="h-12 flex-1" disabled={busy} onClick={() => setStep("done")}>
              {t("reg.no")}
            </Button>
          </div>
        </section>
      )}

      {step === "done" && report && <DoneStep report={report} lang={lang} headingRef={headingRef} onRestart={restart} />}

      <p className="pt-2 text-xs text-muted-foreground">{t("footer.draft")}</p>
    </main>
  );
}

function AnalysingStep({
  lang,
  error,
  headingRef,
  onRetry,
  onBack,
}: {
  lang: Lang;
  error: string | null;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onRetry: () => void;
  onBack: () => void;
}) {
  const [i, setI] = useState(0);
  useEffect(() => {
    // Indicative only — the real call has no progress events. Never implies which analyzer is running.
    const id = setInterval(() => setI((n) => Math.min(n + 1, ANALYSING_STEPS.length - 1)), 8000);
    return () => clearInterval(id);
  }, []);

  if (error) {
    return (
      <section className="space-y-4">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
          {tr(lang, "analysing.fail")}
        </h1>
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <div className="flex gap-2">
          <Button size="lg" className="h-12" onClick={onRetry}>
            {tr(lang, "wiz.retry")}
          </Button>
          <Button size="lg" variant="outline" className="h-12" onClick={onBack}>
            {tr(lang, "wiz.back")}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5" aria-busy="true">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
        {tr(lang, "analysing.heading")}
      </h1>
      <p className="text-muted-foreground">{tr(lang, "analysing.sub")}</p>
      <Progress value={((i + 1) / ANALYSING_STEPS.length) * 90} />
      <ol className="space-y-2 text-sm" aria-live="polite">
        {ANALYSING_STEPS.map((k, n) => (
          <li key={k} className={cn("flex items-center gap-2", n > i && "text-muted-foreground/60")}>
            {n < i ? <Check className="size-4 text-primary" /> : n === i ? <Loader2 className="size-4 animate-spin" /> : <span className="size-4" />}
            {tr(lang, k)}
          </li>
        ))}
      </ol>
    </section>
  );
}

function DoneStep({
  report,
  lang,
  headingRef,
  onRestart,
}: {
  report: Report;
  lang: Lang;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onRestart: () => void;
}) {
  const t = (k: WebKey) => tr(lang, k);
  const registered = report.status === "registered";

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/report/${report.id}`);
      toast.success(t("done.copied"));
    } catch {
      toast.error(t("err.generic"));
    }
  }

  return (
    <section className="space-y-5">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
        {t("done.heading")}
      </h1>
      <p className="text-sm text-muted-foreground">
        {t("done.id")}: <span className="font-mono text-foreground">{report.id}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={registered ? "default" : "secondary"}>{registered ? t("done.registered") : t("done.notRegistered")}</Badge>
        {report.analyzer === "mock" && <Badge variant="outline">{t("badge.simulated")}</Badge>}
        {report.notarization && (
          <Badge variant="outline">
            <ShieldCheck className="size-3" /> {t("done.sealed")}
          </Badge>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <a href={api.pdfUrl(report.id)} download className={cn(buttonVariants({ size: "lg" }), "h-12")}>
          <Download className="size-4" /> {t("done.pdf")}
        </a>
        <Link href={`/report/${report.id}`} target="_blank" rel="noopener" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-12")}>
          <ExternalLink className="size-4" /> {t("done.view")}
        </Link>
        <Button size="lg" variant="outline" className="h-12" onClick={copy}>
          <Copy className="size-4" /> {t("done.copy")}
        </Button>
      </div>
      <Button variant="ghost" className="h-11" onClick={onRestart}>
        {t("done.another")}
      </Button>
    </section>
  );
}
