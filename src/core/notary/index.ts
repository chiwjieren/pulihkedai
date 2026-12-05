// S4 Evidence sealing (Builder 3). rootHash = sha256(sorted(original evidence sha256).join("")).
// Trader-facing UI must not use blockchain words.
import { createHash } from "node:crypto";
import { downloadEvidence, listEvidence, sha256 } from "../media";
import type { Evidence, Notarization } from "../types";
import { notarizeIota } from "./iota";
import { signTimestamp, verifyTimestamp } from "./timestamp";

const originals = (ev: Evidence[]) => ev.filter((e) => e.kind !== "frame");

export function computeRootHash(shas: string[]): string {
  return createHash("sha256").update([...shas].sort().join("")).digest("hex");
}

export async function sealReport(reportId: string): Promise<Notarization> {
  const rootHash = computeRootHash(originals(await listEvidence(reportId)).map((e) => e.sha256));
  const at = new Date().toISOString();
  if (process.env.NOTARY === "iota") {
    try {
      return { method: "iota", rootHash, at, ref: await notarizeIota(rootHash) };
    } catch (err) {
      console.error("[notary] IOTA failed, falling back to timestamp:", err);
    }
  }
  return { method: "timestamp", rootHash, at, ref: signTimestamp(rootHash, at) };
}

/** Re-download originals and verify both the root and its signed timestamp. */
export async function verifyReport(reportId: string, n: Notarization) {
  const ev = originals(await listEvidence(reportId));
  const shas = await Promise.all(ev.map(async (e) => sha256(await downloadEvidence(e))));
  const recomputed = computeRootHash(shas);
  // Only signed timestamps can currently be authenticated.
  const ok = n.method === "timestamp" && recomputed === n.rootHash && verifyTimestamp(n.rootHash, n.at, n.ref);
  return { ok, rootHash: n.rootHash, recomputed, method: n.method, ref: n.ref, at: n.at };
}
