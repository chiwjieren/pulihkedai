"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import type { Evidence, Report } from "@/core/types";

// Minimal scaffold view so bot links work end-to-end. TODO(B1-5): full design per BUILD-SPEC §12.
export function ReportView() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{ report: Report; evidence: Evidence[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getReport(id).then(setData, (e: Error) => setError(e.message));
  }, [id]);

  if (error) return <main className="mx-auto w-full max-w-3xl p-5 text-destructive">{error}</main>;
  if (!data)
    return (
      <main className="mx-auto w-full max-w-3xl space-y-3 p-5">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-40 w-full" />
      </main>
    );

  const { report: r, evidence } = data;
  const frames = evidence.filter((e) => e.kind === "frame");
  const total = r.items.reduce(
    (s, i) => s + i.qty * (i.confirmedUnitRm ?? i.estUnitRm) * (i.condition === "salvageable" ? 0.3 : 1),
    0,
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-5">
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{r.id}</h1>
          <Badge variant="secondary">{r.status}</Badge>
          {r.analyzer === "mock" && <Badge variant="outline">Simulated analysis</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {r.profile.traderName} · {r.profile.district}, {r.profile.state} · {r.createdAt.slice(0, 10)}
        </p>
      </header>

      {r.summary && <p>{r.summary}</p>}

      {frames.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {frames.map((f) => (
            <figure key={f.id} className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed Supabase URLs */}
              <img src={f.url} alt={`Frame ${f.frameIndex}`} className="aspect-4/3 w-full rounded-md object-cover" />
              <figcaption className="text-xs text-muted-foreground">Frame {f.frameIndex}</figcaption>
            </figure>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Items · RM{Math.round(total).toLocaleString()}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-1 text-sm">
            {r.items.map((i) => (
              <li key={i.id}>
                {i.name} — {i.qty} {i.unit}, {i.condition}, RM{i.confirmedUnitRm ?? i.estUnitRm}
                {i.evidenceFrames.length > 0 && ` · Frame ${i.evidenceFrames.join(", ")}`}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <a href={api.pdfUrl(r.id)} className={cn(buttonVariants(), "h-11")}>
        <Download className="size-4" /> Download PDF
      </a>

      <footer className="text-xs text-muted-foreground">Draft values confirmed by owner. Not an official assessment.</footer>
    </main>
  );
}
