"use client";

import { useCallback, useRef, useState } from "react";
import { Check, CheckCheck, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/client";
import { itemValue, lossTotal, rm } from "@/lib/loss";
import { tr } from "@/lib/web-i18n";
import { FrameThumbs } from "./frame-links";
import type { Evidence, ItemEdit, Lang, LossItem, Report } from "@/core/types";

type Draft = { qty?: string; price?: string };

/** B1-3: editable item list. Cards on mobile, table on md+. Every committed edit is PATCHed; the total updates live. */
export function ItemReview({
  report,
  evidence,
  lang,
  onReport,
  onContinue,
}: {
  report: Report;
  evidence: Evidence[];
  lang: Lang;
  onReport: (r: Report) => void;
  onContinue: () => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [pending, setPending] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // Edits are serialised: each PATCH reads the previous result server-side, so never overlap them.
  const send = useCallback(
    (body: { itemEdits?: ItemEdit[]; confirmAll?: boolean }, clear: string[]) => {
      setPending((n) => n + 1);
      const run = queue.current.then(() =>
        api
          .patchReport(report.id, body)
          .then((r) => {
            onReport(r);
            setDrafts((d) => {
              const next = { ...d };
              for (const id of clear) delete next[id];
              return next;
            });
            return true;
          })
          .catch(() => {
            toast.error(tr(lang, "review.saveFail"));
            return false;
          })
          .finally(() => setPending((n) => n - 1)),
      );
      queue.current = run;
      return run;
    },
    [report.id, onReport, lang],
  );

  const parsed = (i: LossItem) => {
    const d = drafts[i.id];
    // An empty box is "not a number yet", not 0 — Number("") === 0 would silently zero the price.
    const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
    const qty = d?.qty !== undefined ? num(d.qty) : i.qty;
    const price = d?.price !== undefined ? num(d.price) : (i.confirmedUnitRm ?? i.estUnitRm);
    return {
      qty: Number.isFinite(qty) && qty >= 1 ? Math.round(qty) : i.qty,
      price: Number.isFinite(price) && price >= 0 ? price : (i.confirmedUnitRm ?? i.estUnitRm),
    };
  };

  const live = report.items.map((i) => {
    const p = parsed(i);
    return { ...i, qty: p.qty, confirmedUnitRm: drafts[i.id]?.price !== undefined ? p.price : i.confirmedUnitRm };
  });
  const total = lossTotal(live);

  function setDraft(id: string, patch: Draft) {
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  }

  function commit(item: LossItem) {
    const d = drafts[item.id];
    if (!d) return;
    const p = parsed(item);
    const edit: ItemEdit = { itemId: item.id };
    if (d.qty !== undefined && p.qty !== item.qty) edit.qty = p.qty;
    if (d.price !== undefined && p.price !== (item.confirmedUnitRm ?? item.estUnitRm)) edit.confirmedUnitRm = p.price;
    if (edit.qty === undefined && edit.confirmedUnitRm === undefined) {
      setDrafts((all) => {
        const next = { ...all };
        delete next[item.id];
        return next;
      });
      return;
    }
    void send({ itemEdits: [edit] }, [item.id]);
  }

  const remove = (item: LossItem) => void send({ itemEdits: [{ itemId: item.id, remove: true }] }, [item.id]);
  const confirmAll = () =>
    void send({ confirmAll: true }, Object.keys(drafts)).then((ok) => {
      if (ok) onContinue();
    });

  const qtyInput = (i: LossItem) => (
    <Input
      type="number"
      inputMode="numeric"
      min={1}
      step={1}
      aria-label={`${tr(lang, "review.qty")} — ${i.name}`}
      className="h-11 w-24"
      value={drafts[i.id]?.qty ?? String(i.qty)}
      onChange={(e) => setDraft(i.id, { qty: e.target.value })}
      onBlur={() => commit(i)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
  const priceInput = (i: LossItem) => (
    <Input
      type="number"
      inputMode="decimal"
      min={0}
      step={1}
      aria-label={`${tr(lang, "review.unitRm")} — ${i.name}`}
      className="h-11 w-32"
      value={drafts[i.id]?.price ?? String(i.confirmedUnitRm ?? i.estUnitRm)}
      onChange={(e) => setDraft(i.id, { price: e.target.value })}
      onBlur={() => commit(i)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
  const statusBadge = (i: LossItem) =>
    i.confirmedUnitRm != null ? (
      <Badge variant="secondary">
        <Check className="size-3" aria-hidden /> {tr(lang, "review.confirmed")}
      </Badge>
    ) : (
      <Badge variant="outline">{tr(lang, "review.estimate")}</Badge>
    );
  const meta = (i: LossItem) => (
    <p className="text-xs text-muted-foreground">
      {i.condition === "salvageable" ? tr(lang, "review.salvage") : tr(lang, `cond.${i.condition}`)} ·{" "}
      {tr(lang, `conf.${i.confidence}`)}
      {i.source === "mentioned" && ` · ${tr(lang, "review.mentioned")}`}
    </p>
  );

  if (report.items.length === 0) {
    return <p className="rounded-2xl bg-muted p-4 text-sm">{tr(lang, "review.empty")}</p>;
  }

  return (
    <div className="space-y-4">
      {/* mobile: cards */}
      <ul className="space-y-3 md:hidden">
        {report.items.map((i) => (
          <li key={i.id}>
            <Card size="sm">
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium leading-snug">{i.name}</p>
                    {meta(i)}
                  </div>
                  {statusBadge(i)}
                </div>
                <FrameThumbs frames={i.evidenceFrames} evidence={evidence} lang={lang} />
                <div className="flex flex-wrap items-end gap-3">
                  <label className="space-y-1 text-xs text-muted-foreground">
                    {tr(lang, "review.qty")} ({i.unit})
                    <div>{qtyInput(i)}</div>
                  </label>
                  <label className="space-y-1 text-xs text-muted-foreground">
                    {tr(lang, "review.unitRm")}
                    <div>{priceInput(i)}</div>
                  </label>
                  <p className="ml-auto pb-2 font-medium">{rm(itemValue(live.find((l) => l.id === i.id)!))}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-11 text-destructive"
                  onClick={() => remove(i)}
                  aria-label={`${tr(lang, "review.remove")} — ${i.name}`}
                >
                  <Trash2 className="size-4" /> {tr(lang, "review.remove")}
                </Button>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {/* desktop: table */}
      <div className="hidden rounded-2xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr(lang, "review.item")}</TableHead>
              <TableHead>{tr(lang, "review.frames")}</TableHead>
              <TableHead>{tr(lang, "review.qty")}</TableHead>
              <TableHead>{tr(lang, "review.unitRm")}</TableHead>
              <TableHead className="text-right">{tr(lang, "review.value")}</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.items.map((i) => (
              <TableRow key={i.id}>
                <TableCell className="max-w-64 whitespace-normal">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{i.name}</span>
                    {statusBadge(i)}
                  </div>
                  {meta(i)}
                </TableCell>
                <TableCell className="whitespace-normal">
                  <FrameThumbs frames={i.evidenceFrames} evidence={evidence} lang={lang} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1.5">
                    {qtyInput(i)}
                    <span className="text-xs text-muted-foreground">{i.unit}</span>
                  </div>
                </TableCell>
                <TableCell>{priceInput(i)}</TableCell>
                <TableCell className="text-right font-medium">{rm(itemValue(live.find((l) => l.id === i.id)!))}</TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 text-destructive"
                    onClick={() => remove(i)}
                    aria-label={`${tr(lang, "review.remove")} — ${i.name}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/60 px-4 py-3">
        <div>
          <p className="text-xs text-muted-foreground">{tr(lang, "review.total")}</p>
          <p className="text-2xl font-semibold tabular-nums" aria-live="polite">
            {rm(total)}
          </p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
          {pending > 0 ? (
            <>
              <Loader2 className="size-3 animate-spin" aria-hidden /> {tr(lang, "review.saving")}
            </>
          ) : (
            <>
              <Check className="size-3" aria-hidden /> {tr(lang, "review.saved")}
            </>
          )}
        </p>
      </div>

      <Button size="lg" className="h-12 w-full" onClick={confirmAll} disabled={pending > 0}>
        <CheckCheck className="size-4" /> {tr(lang, "review.confirmAll")}
      </Button>
    </div>
  );
}
