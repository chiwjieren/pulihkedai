"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertTriangle, Download, Flag, Loader2, LogOut, RefreshCw, Search, Users } from "lucide-react";
import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { FlagBadges } from "@/components/pk/flag-badges";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/client";
import { lossTotal, rm } from "@/lib/loss";
import { LangToggle } from "@/components/pk/lang-toggle";
import { useLang } from "@/lib/use-lang";
import { BUSINESS_NAMES, LOCALE, tr, type WebKey } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";
import type { Lang, Report } from "@/core/types";

// Leaflet touches `window`, so the map is client-only.
const OfficerMap = dynamic(() => import("./officer-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-2xl sm:h-96" />,
});

const POLL_MS = 5000;
const PASS_KEY = "pk-officer-passcode";

// Passcode lives in sessionStorage only (cleared when the tab closes); read through useSyncExternalStore so SSR matches.
const passListeners = new Set<() => void>();
const passStore = {
  get: () => sessionStorage.getItem(PASS_KEY),
  set(v: string | null) {
    if (v) sessionStorage.setItem(PASS_KEY, v);
    else sessionStorage.removeItem(PASS_KEY);
    passListeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    passListeners.add(l);
    return () => void passListeners.delete(l);
  },
};

const logout = () => passStore.set(null); // module-level so Dashboard's polling effect isn't restarted by parent re-renders

export function OfficerDashboard() {
  const passcode = useSyncExternalStore(passStore.subscribe, passStore.get, () => null);
  const [lang, setLang] = useLang("en"); // officers default to English until they pick
  return passcode ? (
    <Dashboard passcode={passcode} onLogout={logout} lang={lang} setLang={setLang} />
  ) : (
    <Gate lang={lang} setLang={setLang} />
  );
}

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <main className={cn("mx-auto w-full flex-1 space-y-5 px-4 py-6 sm:px-5 sm:py-10", wide ? "max-w-6xl" : "max-w-md")}>{children}</main>;
}

function Gate({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const t = (k: WebKey, v?: Record<string, string | number>) => tr(lang, k, v);
  const [value, setValue] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const code = value.trim();
    if (!code) return;
    setChecking(true);
    setError(null);
    try {
      await api.listReports(code, "registered"); // 401 if wrong
      passStore.set(code);
    } catch (err) {
      setError(/passcode/i.test((err as Error).message) ? t("off.badPass") : (err as Error).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Shell>
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-sm font-medium text-primary">
            PulihKedai
          </Link>
          <LangToggle lang={lang} onChange={setLang} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("off.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("off.gateSub")}</p>
      </header>
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="passcode" className="text-sm font-medium">
          {t("off.passcode")}
        </label>
        <Input
          id="passcode"
          type="password"
          className="h-11"
          autoComplete="current-password"
          autoFocus
          value={value}
          aria-invalid={!!error}
          onChange={(e) => setValue(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="h-12 w-full" disabled={checking || !value.trim()}>
          {checking && <Loader2 className="size-4 animate-spin" />}
          {t("off.open")}
        </Button>
      </form>
    </Shell>
  );
}

function Dashboard({ passcode, onLogout, lang, setLang }: { passcode: string; onLogout: () => void; lang: Lang; setLang: (l: Lang) => void }) {
  const t = (k: WebKey, v?: Record<string, string | number>) => tr(lang, k, v);
  const chartConfig = { total: { label: t("off.chartLabel"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [exporting, setExporting] = useState(false);
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [noSsmOnly, setNoSsmOnly] = useState(false);

  const load = useCallback(() => {
    api.listReports(passcode, "registered").then(
      (list) => {
        setReports(list);
        setError(null);
        setUpdatedAt(new Date());
      },
      (e: Error) => {
        if (/passcode/i.test(e.message)) return onLogout();
        setError(e.message);
      },
    );
  }, [passcode, onLogout]);

  // 5 s polling (BUILD-SPEC §12); paused while the tab is hidden, refreshed as soon as it's visible again.
  useEffect(() => {
    load();
    const tick = () => document.visibilityState === "visible" && load();
    const id = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  const rows = useMemo(() => (reports ?? []).map((r) => ({ r, total: lossTotal(r.items) })), [reports]);

  const kpi = useMemo(
    () => ({
      count: rows.length,
      total: rows.reduce((s, x) => s + x.total, 0),
      noSsm: rows.filter((x) => !x.r.profile.hasSsm).length,
      flagged: rows.filter((x) => x.r.flags.length > 0).length,
    }),
    [rows],
  );

  const byDistrict = useMemo(() => {
    const m = new Map<string, { district: string; total: number; count: number }>();
    for (const { r, total } of rows) {
      const key = r.profile.district.trim() || "—";
      const cur = m.get(key) ?? { district: key, total: 0, count: 0 };
      cur.total += total;
      cur.count += 1;
      m.set(key, cur);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(({ r }) => {
      if (district && (r.profile.district.trim() || "—") !== district) return false;
      if (flaggedOnly && r.flags.length === 0) return false;
      if (noSsmOnly && r.profile.hasSsm) return false;
      if (!needle) return true;
      return [r.id, r.profile.traderName, r.profile.businessName, r.profile.district, r.profile.state]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(needle));
    });
  }, [rows, q, district, flaggedOnly, noSsmOnly]);

  const unmapped = filtered.filter((x) => x.r.profile.lat == null || x.r.profile.lng == null).length;

  async function exportCsv() {
    setExporting(true);
    try {
      // Passcode goes in a header, not the URL, so it doesn't end up in history or logs.
      const res = await fetch("/api/officer/export", { headers: { "x-officer-passcode": passcode } });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `pulihkedai-register-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  const toggleDistrict = (d: string) => setDistrict((cur) => (cur === d ? null : d));
  const filtersActive = !!(district || flaggedOnly || noSsmOnly || q);

  return (
    <Shell wide>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Link href="/" className="text-sm font-medium text-primary">
            PulihKedai
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{t("off.title")}</h1>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="off">
            <RefreshCw className="size-3" aria-hidden />
            {updatedAt ? t("off.updated", { time: updatedAt.toLocaleTimeString(LOCALE[lang]), s: POLL_MS / 1000 }) : t("off.loading")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LangToggle lang={lang} onChange={setLang} />
          <Button variant="outline" className="h-11" onClick={exportCsv} disabled={exporting || !rows.length}>
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {t("off.export")}
          </Button>
          <Button variant="ghost" className="h-11" onClick={onLogout}>
            <LogOut className="size-4" /> {t("off.signOut")}
          </Button>
        </div>
      </header>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            {error}
            <Button size="sm" variant="outline" className="h-9" onClick={load}>
              {t("off.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {!reports && !error ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : reports ? (
        <>
          <section aria-label={t("off.kpi.label")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label={t("off.kpi.count")} value={kpi.count.toLocaleString("en-MY")} icon={Users} />
            <Kpi label={t("off.kpi.total")} value={rm(kpi.total)} />
            <Kpi label={t("off.kpi.noSsm")} value={kpi.noSsm.toLocaleString("en-MY")} />
            <Kpi label={t("off.kpi.flagged")} value={kpi.flagged.toLocaleString("en-MY")} icon={Flag} tone={kpi.flagged ? "alert" : undefined} />
          </section>

          {rows.length === 0 ? (
            <p className="rounded-2xl bg-muted p-6 text-center text-sm">
              {t("off.empty")}
            </p>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                    {t("off.byDistrict")}
                    {district && (
                      <Button size="sm" variant="outline" className="h-9" onClick={() => setDistrict(null)}>
                        {t("off.clear", { d: district })}
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ChartContainer config={chartConfig} className="w-full" style={{ height: Math.max(120, Math.min(byDistrict.length, 8) * 40 + 30) }}>
                    <BarChart data={byDistrict.slice(0, 8)} layout="vertical" margin={{ left: 0, right: 12 }}>
                      <YAxis dataKey="district" type="category" tickLine={false} axisLine={false} width={96} />
                      <XAxis dataKey="total" type="number" hide />
                      <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel formatter={(v, _n, item) => `${rm(Number(v))} · ${t("off.reportsN", { n: (item.payload as { count: number }).count })}`} />} />
                      <Bar
                        dataKey="total"
                        radius={8}
                        cursor="pointer"
                        onClick={(d) => {
                          const row = d as unknown as { district?: string; payload?: { district?: string } };
                          const name = row.district ?? row.payload?.district;
                          if (name) toggleDistrict(name);
                        }}
                      >
                        {byDistrict.slice(0, 8).map((d) => (
                          <Cell key={d.district} fill={!district || district === d.district ? "var(--color-total)" : "var(--chart-2)"} fillOpacity={!district || district === d.district ? 1 : 0.35} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                  {/* keyboard / screen-reader route to the same filter */}
                  <ul className="flex flex-wrap gap-1.5">
                    {byDistrict.map((d) => (
                      <li key={d.district}>
                        <Button
                          size="sm"
                          variant={district === d.district ? "default" : "outline"}
                          className="h-9"
                          aria-pressed={district === d.district}
                          onClick={() => toggleDistrict(d.district)}
                        >
                          {d.district} · {rm(d.total)}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("off.map")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <OfficerMap rows={filtered} lang={lang} />
                  <p className="text-xs text-muted-foreground">
                    {t("off.mapNote")}
                    {unmapped > 0 && ` ${t("off.mapUnmapped", { n: unmapped })}`}
                  </p>
                </CardContent>
              </Card>

              <section className="space-y-3" aria-label={t("off.reports")}>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-52 flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                      type="search"
                      className="h-11 pl-9"
                      placeholder={t("off.search")}
                      aria-label={t("off.searchLabel")}
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                  </div>
                  <Button variant={flaggedOnly ? "default" : "outline"} className="h-11" aria-pressed={flaggedOnly} onClick={() => setFlaggedOnly((v) => !v)}>
                    <Flag className="size-4" /> {t("off.flaggedOnly")}
                  </Button>
                  <Button variant={noSsmOnly ? "default" : "outline"} className="h-11" aria-pressed={noSsmOnly} onClick={() => setNoSsmOnly((v) => !v)}>
                    {t("off.noSsmOnly")}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {t("off.showing", { n: filtered.length, m: rows.length })}
                  {filtered.length > 0 && ` · ${rm(filtered.reduce((s, x) => s + x.total, 0))}`}
                </p>

                {filtered.length === 0 ? (
                  <div className="rounded-2xl bg-muted p-6 text-center text-sm">
                    {t("off.noMatch")}
                    {filtersActive && (
                      <div className="pt-3">
                        <Button
                          variant="outline"
                          className="h-11"
                          onClick={() => {
                            setQ("");
                            setDistrict(null);
                            setFlaggedOnly(false);
                            setNoSsmOnly(false);
                          }}
                        >
                          {t("off.clearFilters")}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <ul className="space-y-3 md:hidden">
                      {filtered.map(({ r, total }) => (
                        <li key={r.id}>
                          <Card size="sm">
                            <CardContent className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <Link href={`/report/${r.id}`} className="font-mono text-sm font-medium text-primary underline-offset-2 hover:underline">
                                    {r.id}
                                  </Link>
                                  <p className="font-medium">{r.profile.traderName}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {[r.profile.businessName, r.profile.district, r.profile.state].filter(Boolean).join(" · ")}
                                  </p>
                                </div>
                                <p className="shrink-0 font-semibold tabular-nums">{rm(total)}</p>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <Badge variant={r.profile.hasSsm ? "secondary" : "outline"}>{r.profile.hasSsm ? t("off.ssm") : t("off.noSsm")}</Badge>
                                {r.analyzer === "mock" && <Badge variant="outline">{t("off.simulated")}</Badge>}
                              </div>
                              <FlagBadges flags={r.flags} lang={lang} showDetail />
                            </CardContent>
                          </Card>
                        </li>
                      ))}
                    </ul>

                    <div className="hidden rounded-2xl border bg-card md:block">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("off.col.report")}</TableHead>
                            <TableHead>{t("off.col.trader")}</TableHead>
                            <TableHead>{t("off.col.district")}</TableHead>
                            <TableHead className="text-right">{t("off.col.loss")}</TableHead>
                            <TableHead>{t("off.ssm")}</TableHead>
                            <TableHead>{t("off.col.flags")}</TableHead>
                            <TableHead>{t("off.col.registered")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map(({ r, total }) => (
                            <TableRow key={r.id}>
                              <TableCell>
                                <Link href={`/report/${r.id}`} className="font-mono text-sm font-medium text-primary underline-offset-2 hover:underline">
                                  {r.id}
                                </Link>
                                {r.analyzer === "mock" && <Badge variant="outline" className="ml-2">{t("off.simulated")}</Badge>}
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                <p className="font-medium">{r.profile.traderName}</p>
                                <p className="text-xs text-muted-foreground">
                                  {[r.profile.businessName, BUSINESS_NAMES[r.profile.businessType]?.[lang]].filter(Boolean).join(" · ")}
                                </p>
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                {r.profile.district}
                                <span className="text-muted-foreground">, {r.profile.state}</span>
                              </TableCell>
                              <TableCell className="text-right font-medium tabular-nums">{rm(total)}</TableCell>
                              <TableCell>{r.profile.hasSsm ? t("off.yes") : <span className="text-muted-foreground">{t("off.no")}</span>}</TableCell>
                              <TableCell className="max-w-72 whitespace-normal">
                                <FlagBadges flags={r.flags} lang={lang} showDetail />
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-muted-foreground">
                                {r.registeredAt ? new Date(r.registeredAt).toLocaleString(LOCALE[lang], { dateStyle: "medium", timeStyle: "short" }) : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </>
      ) : null}

      <p className="text-xs text-muted-foreground">
        {t("off.footer")}
      </p>
    </Shell>
  );
}

function Kpi({ label, value, icon: Icon, tone }: { label: string; value: string; icon?: typeof Users; tone?: "alert" }) {
  return (
    <Card size="sm">
      <CardContent className="space-y-1">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {Icon && <Icon className="size-3.5" aria-hidden />}
          {label}
        </p>
        <p className={cn("text-2xl font-semibold tabular-nums", tone === "alert" && "text-destructive")}>{value}</p>
      </CardContent>
    </Card>
  );
}
