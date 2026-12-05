export type Check = { status: "pass" | "warn" | "fail"; name: string; detail: string };

function safeServiceUrl(url: URL): boolean {
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return !url.username && !url.password && (url.protocol === "https:" || (loopback && url.protocol === "http:"));
}

/** Service-role headers must never follow redirects to another origin. */
export function fetchSupabase(url: URL, options: { key: string; method: "GET" | "HEAD" }): Promise<Response> {
  if (!safeServiceUrl(url)) throw new Error("Supabase diagnostics require HTTPS or explicit loopback development.");
  return fetch(url, {
    method: options.method,
    headers: { apikey: options.key, Authorization: `Bearer ${options.key}` },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

/** Reports configuration readiness without returning credentials or user data. */
export function checkDemoConfig(env: NodeJS.ProcessEnv, remoteDemo = false): Check[] {
  const checks: Check[] = [];
  for (const name of ["TELEGRAM_BOT_TOKEN", "SUPABASE_SERVICE_ROLE_KEY"] as const) {
    checks.push(env[name]?.trim()
      ? { status: "pass", name, detail: "Configured; value hidden." }
      : { status: "fail", name, detail: "Set in .env.local." });
  }
  const parseUrl = (value: string | undefined): URL | null => {
    try { return value ? new URL(value) : null; } catch { return null; }
  };
  const supabase = parseUrl(env.SUPABASE_URL);
  checks.push(supabase && safeServiceUrl(supabase)
    ? { status: "pass", name: "SUPABASE_URL", detail: "Valid server URL; value hidden." }
    : { status: "fail", name: "SUPABASE_URL", detail: "Use HTTPS for Supabase, or HTTP only for an explicit loopback development host." });

  const base = parseUrl(env.PUBLIC_BASE_URL);
  const local = base && ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(base.hostname);
  const validBase = base && ["http:", "https:"].includes(base.protocol) && !base.username && !base.password && !base.search && !base.hash && (base.pathname === "/" || base.pathname === "");
  checks.push(!validBase
    ? { status: "fail", name: "PUBLIC_BASE_URL", detail: "Set the app origin, without a path, query or credentials." }
    : local || base.protocol !== "https:"
      ? { status: remoteDemo ? "fail" : "warn", name: "PUBLIC_BASE_URL", detail: "Local/LAN testing only. Use the HTTPS cloudflared origin for phone report links." }
      : { status: "pass", name: "PUBLIC_BASE_URL", detail: "HTTPS origin configured; reachability still needs checking." });

  checks.push(env.ANALYZER === "mock" || !env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
    ? { status: "warn", name: "Analyzer", detail: "Mock analysis expected; keep Simulated analysis disclosures visible." }
    : { status: "pass", name: "Analyzer", detail: "Gemini key configured; real calls can still fall back to mock." });
  checks.push(!env.OFFICER_PASSCODE?.trim() || env.OFFICER_PASSCODE === "demo1234"
    ? { status: "warn", name: "Officer access", detail: "Set a non-default OFFICER_PASSCODE before exposing the app through a tunnel." }
    : { status: "pass", name: "Officer access", detail: "Non-default passcode configured; value hidden." });
  if (!env.NOTARY?.trim()) {
    checks.push({ status: "warn", name: "Evidence sealing", detail: "Disabled. Optional for the required Telegram flow." });
  } else if (!["timestamp", "iota"].includes(env.NOTARY)) {
    checks.push({ status: "fail", name: "Evidence sealing", detail: "NOTARY must be empty, timestamp or iota." });
  } else {
    const key = env.NOTARY_SIGNING_KEY ?? "";
    const validKey = key.length === 64 && /^[0-9a-fA-F]+$/.test(key);
    checks.push({ status: validKey ? "pass" : "warn", name: "Evidence sealing", detail: validKey
      ? env.NOTARY === "iota" ? "IOTA is unavailable; signed timestamp fallback configured." : "Signed timestamp configured; preserve the signing key for verification."
      : "Set a 64-character hex signing seed or disable NOTARY. Registration may proceed without a seal." });
  }
  return checks;
}
