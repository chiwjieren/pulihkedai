// S1 — Builder 3. WhatsApp Cloud API webhook (test number). Only after all Must haves work.
// GET: Meta verification handshake. POST: respond 200 fast, process async via src/bot/flow.ts.

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  // TODO(B3): map body.entry[].changes[].value.messages[] → Incoming, then
  // handleIncoming(whatsappAdapter, msg) without awaiting (after(...) from next/server).
  void body;
  return new Response("OK", { status: 200 });
}
