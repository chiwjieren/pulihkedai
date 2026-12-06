// Offline integration checks. Run with pnpm exec tsx --test scripts/notary.test.ts.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { computeRootHash, evidenceLeaf, sealReport, verifyReport } from "../src/core/notary";
import { signTimestamp, verifyTimestamp } from "../src/core/notary/timestamp";
import { BUCKET } from "../src/core/supabase";

const reportId = "PK-NOTARY";
const at = "2026-12-05T06:32:00.000Z";
const rootHash = "7c9752beca0079fb60b7b391e16437c03448c96b62813deb6e4fea9cf8b80f0f";

test("timestamp verification requires a complete Ed25519 signature", (context) => {
  const originalSeed = process.env.NOTARY_SIGNING_KEY;
  context.after(() => {
    if (originalSeed === undefined) delete process.env.NOTARY_SIGNING_KEY;
    else process.env.NOTARY_SIGNING_KEY = originalSeed;
  });

  process.env.NOTARY_SIGNING_KEY = randomBytes(32).toString("hex");
  const signature = signTimestamp(rootHash, at);
  assert.equal(verifyTimestamp(rootHash, at, signature), true);
  assert.equal(verifyTimestamp(rootHash, at, `${signature}zz`), false);
  assert.equal(verifyTimestamp(rootHash, at, signature.slice(0, -2)), false);
  assert.equal(verifyTimestamp(rootHash, at, "00".repeat(64)), false);
  assert.equal(verifyTimestamp("00".repeat(32), at, signature), false);
  assert.equal(verifyTimestamp(rootHash, "2026-12-05T06:33:00.000Z", signature), false);

  process.env.NOTARY_SIGNING_KEY = randomBytes(32).toString("hex");
  assert.equal(verifyTimestamp(rootHash, at, signature), false);

  delete process.env.NOTARY_SIGNING_KEY;
  assert.throws(() => signTimestamp(rootHash, at), /NOTARY_SIGNING_KEY/);
  assert.equal(verifyTimestamp(rootHash, at, signature), false);

  process.env.NOTARY_SIGNING_KEY = "z".repeat(64);
  assert.throws(() => signTimestamp(rootHash, at), /NOTARY_SIGNING_KEY/);
  assert.equal(verifyTimestamp(rootHash, at, signature), false);
});

test("report verification rehashes original files and authenticates the seal", async (context) => {
  const env: Record<string, string> = {
    NOTARY: "timestamp",
    NOTARY_SIGNING_KEY: randomBytes(32).toString("hex"),
    SUPABASE_URL: "https://notary-test.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "offline-placeholder",
  };
  for (const [name, value] of Object.entries(env)) {
    const original = process.env[name];
    context.after(() => {
      if (original === undefined) delete process.env[name];
      else process.env[name] = original;
    });
    process.env[name] = value;
  }

  const files = new Map([
    [`${reportId}/photo`, "photo bytes"],
    [`${reportId}/video`, "video bytes"],
    [`${reportId}/voice`, "voice bytes"],
    [`${reportId}/frame`, "frame bytes"],
  ]);
  const rows = [...files].map(([storagePath, bytes], index) => {
    const kind = storagePath.split("/")[1];
    return {
      id: `${reportId}-${index}`,
      report_id: reportId,
      kind,
      storage_path: storagePath,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      size_kb: 1,
      mime: "application/octet-stream",
      received_at: at,
      captured_at: null as string | null,
      gps_lat: null as number | null,
      gps_lng: null as number | null,
      frame_index: kind === "frame" ? 1 : null,
      parent_id: kind === "frame" ? `${reportId}-1` : null,
    };
  });

  const fakeFetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    assert.equal(url.origin, env.SUPABASE_URL);
    if (url.pathname === "/rest/v1/evidence") {
      assert.equal(request.method, "GET");
      assert.equal(url.searchParams.get("report_id"), `eq.${reportId}`);
      return Response.json(rows);
    }
    const storagePath = `/storage/v1/object/sign/${BUCKET}/`;
    assert.ok(url.pathname.startsWith(storagePath));
    const path = url.pathname.slice(storagePath.length);
    assert.ok(files.has(path));
    if (request.method === "POST") {
      assert.equal(request.headers.get("authorization"), `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`);
      assert.deepEqual(await request.json(), { expiresIn: 60 });
      return Response.json({ signedURL: `/object/sign/${BUCKET}/${path}?token=sample-signed-token` });
    }
    assert.equal(request.method, "GET");
    assert.equal(url.searchParams.get("token"), "sample-signed-token");
    assert.equal(request.cache, "no-store");
    const bytes = files.get(path);
    assert.notEqual(bytes, undefined);
    return new Response(bytes);
  };
  context.mock.method(globalThis, "fetch", fakeFetch);

  rows[0].captured_at = "2026-11-17T09:00:00.000Z"; // the photo carries capture time + GPS
  rows[0].gps_lat = 3.3412;
  rows[0].gps_lng = 101.2501;
  const originalShas = rows.filter((r) => r.kind !== "frame").map((r) => r.sha256);
  // legacy (v1) root = file hashes only; pinned so old seals keep verifying
  assert.equal(computeRootHash(originalShas), rootHash);
  const v2Root = computeRootHash(
    rows.filter((r) => r.kind !== "frame").map((r) =>
      evidenceLeaf(r.sha256, { capturedAt: r.captured_at ?? undefined, gpsLat: r.gps_lat ?? undefined, gpsLng: r.gps_lng ?? undefined }),
    ),
  );

  const seal = await sealReport(reportId);
  assert.equal(seal.method, "timestamp");
  assert.equal(seal.v, 2);
  assert.equal(seal.rootHash, v2Root);
  assert.notEqual(seal.rootHash, rootHash);

  rows.reverse();
  files.set(`${reportId}/frame`, "changed frame bytes");
  assert.deepEqual(await verifyReport(reportId, seal), { ...seal, ok: true, recomputed: v2Root });

  // a legacy seal (no v) still verifies against file hashes only
  const legacy = { method: "timestamp" as const, rootHash, at, ref: signTimestamp(rootHash, at) };
  assert.equal((await verifyReport(reportId, legacy)).ok, true);

  // editing the recorded location (not the file) breaks a v2 seal
  const photoRow = rows.find((r) => r.kind === "photo")!;
  photoRow.gps_lat = 2.0;
  assert.equal((await verifyReport(reportId, seal)).ok, false);
  photoRow.gps_lat = 3.3412;

  const badSignature = await verifyReport(reportId, { ...seal, ref: "00".repeat(64) });
  assert.equal(badSignature.recomputed, seal.rootHash);
  assert.equal(badSignature.ok, false);

  const unsupportedSeal = await verifyReport(reportId, { ...seal, method: "iota", ref: "offline-reference" });
  assert.equal(unsupportedSeal.recomputed, seal.rootHash);
  assert.equal(unsupportedSeal.ok, false);

  process.env.NOTARY = "iota";
  const fallbackSeal = await sealReport(reportId);
  assert.equal(fallbackSeal.method, "timestamp");
  assert.equal((await verifyReport(reportId, fallbackSeal)).ok, true);

  files.set(`${reportId}/photo`, "changed photo bytes");
  const tampered = await verifyReport(reportId, seal);
  assert.notEqual(tampered.recomputed, seal.rootHash);
  assert.equal(tampered.ok, false);
});
