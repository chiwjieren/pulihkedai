// Browser-safe copy of the loss formula in src/core/aid.ts (core runtime code can't be imported client-side).
// lossTotal = Σ qty × (confirmedUnitRm ?? estUnitRm) × (salvageable ? 0.3 : 1)
import type { LossItem } from "@/core/types";

export function itemValue(i: Pick<LossItem, "qty" | "confirmedUnitRm" | "estUnitRm" | "condition">): number {
  return i.qty * (i.confirmedUnitRm ?? i.estUnitRm) * (i.condition === "salvageable" ? 0.3 : 1);
}

export function lossTotal(items: Parameters<typeof itemValue>[0][]): number {
  return Math.round(items.reduce((s, i) => s + itemValue(i), 0));
}

export const rm = (n: number) => "RM" + Math.round(n).toLocaleString("en-MY");
