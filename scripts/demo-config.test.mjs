import assert from "node:assert/strict";
import test from "node:test";
import { checkDemoConfig, fetchSupabase } from "./demo-config.ts";

const ready = {
  TELEGRAM_BOT_TOKEN: "123456:SampleSecretToken",
  SUPABASE_SERVICE_ROLE_KEY: "SampleSecretServiceKey",
  SUPABASE_URL: "https://sample.supabase.co",
  PUBLIC_BASE_URL: "https://sample.trycloudflare.com",
  OFFICER_PASSCODE: "SamplePasscode",
  ANALYZER: "mock",
};

test("missing credentials block readiness and no check exposes secret values", () => {
  assert.equal(checkDemoConfig({}).filter(c => c.status === "fail").length, 4);
  const serialized = JSON.stringify(checkDemoConfig(ready));
  for (const secret of [ready.TELEGRAM_BOT_TOKEN, ready.SUPABASE_SERVICE_ROLE_KEY, ready.OFFICER_PASSCODE]) {
    assert.ok(!serialized.includes(secret));
  }
});

test("localhost can be used locally but fails remote demo readiness", () => {
  const env = { ...ready, PUBLIC_BASE_URL: "http://localhost:3000" };
  assert.equal(checkDemoConfig(env).find(c => c.name === "PUBLIC_BASE_URL").status, "warn");
  assert.equal(checkDemoConfig(env, true).find(c => c.name === "PUBLIC_BASE_URL").status, "fail");
});

test("rejects report link origins containing credentials, paths, query or non-web protocols", () => {
  for (const url of ["https://user:pass@example.com", "https://example.com/report", "https://example.com/?key=secret", "file:///tmp/app", "broken"]) {
    assert.equal(checkDemoConfig({ ...ready, PUBLIC_BASE_URL: url }).find(c => c.name === "PUBLIC_BASE_URL").status, "fail");
  }
});

test("credential-bearing Supabase probes require HTTPS except explicit loopback development", () => {
  for (const url of ["http://sample.supabase.co", "http://192.168.1.10:54321", "http://localhost.example.com"]) {
    assert.equal(checkDemoConfig({ ...ready, SUPABASE_URL: url }).find(c => c.name === "SUPABASE_URL").status, "fail");
  }
  for (const url of ["http://localhost:54321", "http://127.0.0.1:54321", "http://[::1]:54321", "https://sample.supabase.co"]) {
    assert.equal(checkDemoConfig({ ...ready, SUPABASE_URL: url }).find(c => c.name === "SUPABASE_URL").status, "pass");
  }
});

test("service-role requests reject redirects and do not fetch unsafe HTTP hosts", async (context) => {
  const calls = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return new Response(null, { status: 200 });
  });
  const key = "Sample: service-role key";
  for (const method of ["HEAD", "GET"]) {
    await fetchSupabase(new URL("https://sample.supabase.co/rest/v1/reports"), { method, key });
  }
  assert.equal(calls.length, 2);
  for (const { options } of calls) {
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.apikey, key);
    assert.equal(options.signal.aborted, false);
  }
  assert.throws(() => fetchSupabase(new URL("http://remote.example.com"), { method: "GET", key }), /HTTPS/);
  assert.equal(calls.length, 2);
});

test("mock readiness is explicit, and sealing never claims IOTA succeeded", () => {
  const checks = checkDemoConfig({ ...ready, NOTARY: "iota", NOTARY_SIGNING_KEY: "a".repeat(64) });
  assert.equal(checks.filter(c => c.status === "fail").length, 0);
  assert.match(checks.find(c => c.name === "Analyzer").detail, /Mock/);
  assert.match(checks.find(c => c.name === "Evidence sealing").detail, /unavailable/);
  assert.equal(checkDemoConfig({ ...ready, NOTARY: "other" }).find(c => c.name === "Evidence sealing").status, "fail");
  assert.equal(checkDemoConfig({ ...ready, NOTARY: "timestamp", NOTARY_SIGNING_KEY: "a".repeat(64) + "\n" }).find(c => c.name === "Evidence sealing").status, "warn");
});
