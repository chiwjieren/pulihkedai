// S4 Evidence sealing (Builder 3). Trader-facing UI must not use blockchain words.
//
// v2 (current): each original file is one leaf that binds its bytes to its capture metadata:
//   leaf     = sha256("<file sha256>|<capturedAt>|<gpsLat>|<gpsLng>")
//   rootHash = sha256(sorted(leaves).join(""))
// so changing a file, OR editing its recorded capture time / location, breaks verification.
// Legacy (no `v`): rootHash = sha256(sorted(file sha256).join("")).
import { createHash } from "node:crypto";
import { downloadEvidence, listEvidence, sha256 } from "../media";
import type { Evidence, Notarization } from "../types";
import { notarizeIota } from "./iota";
import { signTimestamp, verifyTimestamp } from "./timestamp";

const originals = (ev: Evidence[]) => ev.filter((e) => e.kind !== "frame");

export function computeRootHash(shas: string[]): string {
  return createHash("sha256").update([...shas].sort().join("")).digest("hex");
}

/** One v2 leaf: the file's bytes (via its hash) bound to its capture time and GPS. */
export function evidenceLeaf(
  fileSha: string,
  e: Pick<Evidence, "capturedAt" | "gpsLat" | "gpsLng" | "captureSource">,
): string {
  const parts = [e.capturedAt ?? "", e.gpsLat ?? "", e.gpsLng ?? ""];
  // Live-stamped captures also bind how they were stamped (file-metadata leaves stay as before).
  if (e.captureSource === "site" || e.captureSource === "camera") parts.push(e.captureSource);
  const meta = parts.join("|");
  return createHash("sha256").update(`${fileSha}|${meta}`).digest("hex");
}

export async function sealReport(reportId: string): Promise<Notarization> {
  const leaves = originals(await listEvidence(reportId)).map((e) => evidenceLeaf(e.sha256, e));
  const rootHash = computeRootHash(leaves);
  const at = new Date().toISOString();
  if (process.env.NOTARY === "iota") {
    try {
      return { method: "iota", rootHash, at, ref: await notarizeIota(rootHash), v: 2 };
    } catch (err) {
      console.error("[notary] IOTA failed, falling back to timestamp:", err);
    }
  }
  return { method: "timestamp", rootHash, at, ref: signTimestamp(rootHash, at), v: 2 };
}

/** Re-download originals and verify both the root and its signed timestamp. */
export async function verifyReport(reportId: string, n: Notarization) {
  const ev = originals(await listEvidence(reportId));
  const shas = await Promise.all(ev.map(async (e) => sha256(await downloadEvidence(e))));
  const recomputed = computeRootHash(n.v === 2 ? shas.map((s, i) => evidenceLeaf(s, ev[i])) : shas);
  // Only signed timestamps can currently be authenticated.
  const ok = n.method === "timestamp" && recomputed === n.rootHash && verifyTimestamp(n.rootHash, n.at, n.ref);
  return { ok, rootHash: n.rootHash, recomputed, method: n.method, ref: n.ref, at: n.at, ...(n.v ? { v: n.v } : {}) };
}
