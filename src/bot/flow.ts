// Channel-agnostic state machine (BUILD-SPEC §11). Telegram and WhatsApp adapters both call handleIncoming().
import { lossTotal, itemValue } from "../core/aid";
import { analyseReport } from "../core/analyzer";
import { BUSINESS_LABELS, formatRm, t } from "../core/i18n";
import { saveMedia } from "../core/media";
import { renderReportPdf } from "../core/pdf/ReportPdf";
import { createReport, editItems, getReport, registerReport, updateReport, confirmItems } from "../core/reports";
import { getScheme } from "../core/schemes";
import { BUSINESS_TYPES, type BusinessType, type Lang, type Profile, type Report } from "../core/types";
import { clearSession, getSession, saveSession, type Session } from "./session";

export interface ChannelAdapter {
  channel: "telegram" | "whatsapp";
  sendText(chatId: string, text: string): Promise<void>;
  /** WA: ≤3 reply buttons, >3 list message */
  sendButtons(chatId: string, text: string, buttons: { id: string; label: string }[]): Promise<void>;
  sendFile(chatId: string, file: Buffer, filename: string, caption?: string): Promise<void>;
  downloadMedia(ref: string): Promise<{ buffer: Buffer; mime: string; filename: string }>;
}

export type Incoming =
  | { type: "text"; chatId: string; text: string }
  | { type: "button"; chatId: string; id: string }
  | { type: "location"; chatId: string; lat: number; lng: number }
  | { type: "media"; chatId: string; kind: "photo" | "video" | "voice"; ref: string };

const FLAG_KEYS = ["hasSsm", "insured", "hasLoan", "salesDropped"] as const;
const ALBUM_DEBOUNCE_MS = 2000;

// ---- per-chat serial queue: messages from one chat are handled strictly in order ----
const queues = new Map<string, Promise<void>>();
export function handleIncoming(adapter: ChannelAdapter, msg: Incoming): Promise<void> {
  const key = `${adapter.channel}:${msg.chatId}`;
  const next = (queues.get(key) ?? Promise.resolve())
    .then(() => step(adapter, msg))
    .catch(async (err) => {
      console.error("[bot]", err);
      const s = await getSession(adapter.channel, msg.chatId).catch(() => null);
      await adapter.sendText(msg.chatId, t(s?.data.lang ?? "ms", "bot.error")).catch(() => {});
    });
  queues.set(key, next);
  return next;
}

// ---- album debounce: "Received 3 files ✅" after 2 s of quiet ----
const albumTimers = new Map<string, { timer: NodeJS.Timeout; n: number }>();
function ackMedia(adapter: ChannelAdapter, chatId: string, lang: Lang) {
  const key = `${adapter.channel}:${chatId}`;
  const prev = albumTimers.get(key);
  if (prev) clearTimeout(prev.timer);
  const n = (prev?.n ?? 0) + 1;
  const timer = setTimeout(() => {
    albumTimers.delete(key);
    void adapter.sendButtons(chatId, t(lang, "bot.received", { n }), [{ id: "media:done", label: t(lang, "bot.done") }]);
  }, ALBUM_DEBOUNCE_MS);
  albumTimers.set(key, { timer, n });
}

const yesNo = (L: Lang, prefix: string) => [
  { id: `${prefix}:yes`, label: t(L, "bot.ya") },
  { id: `${prefix}:no`, label: t(L, "bot.tidak") },
];

function mytDate(daysAgo: number): string {
  const d = new Date(Date.now() + 8 * 3600_000 - daysAgo * 86400_000); // MYT = UTC+8
  return d.toISOString().slice(0, 10);
}

async function patchProfile(s: Session, patch: Partial<Profile>) {
  const r = await getReport(s.reportId!);
  if (!r) throw new Error("report missing");
  await updateReport(r.id, { profile: { ...r.profile, ...patch } });
}

export function reviewText(r: Report): string {
  const L = r.lang;
  const lines = r.items.map(
    (i, n) =>
      `${n + 1}. ${i.name} — ${i.qty} ${i.unit}, ${i.condition}, ${formatRm(i.confirmedUnitRm ?? i.estUnitRm)}${i.confirmedUnitRm == null ? "*" : ""}/unit = ${formatRm(itemValue(i))}` +
      (i.evidenceFrames.length ? ` [Frame ${i.evidenceFrames.join(",")}]` : ""),
  );
  return [
    r.analyzer === "mock" ? t(L, "bot.simulated") : null,
    r.summary,
    r.waterLevelCm != null ? `${t(L, "label.waterLevel")}: ~${r.waterLevelCm} cm` : null,
    "",
    ...lines,
    "",
    `${t(L, "label.total")}: ${formatRm(lossTotal(r.items))}`,
    t(L, "bot.reviewHelp"),
  ]
    .filter((x) => x != null)
    .join("\n");
}

export function aidText(r: Report): string {
  const L = r.lang;
  const icon = { likely: "🟢", maybe: "🟡", not_eligible: "⚪" } as const;
  return [
    t(L, "label.aid"),
    ...r.aid.map((a) =>
      [
        `\n${icon[a.eligibility]} ${getScheme(a.schemeId)?.name[L] ?? a.schemeId} — ${t(L, `eligibility.${a.eligibility}`)}` +
          (a.estAmountRm != null ? ` (~${formatRm(a.estAmountRm)})` : ""),
        a.reason,
        `ℹ️ ${a.statusFlag}`,
        a.missingDocs.length ? `📎 ${a.missingDocs.join("; ")}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    ),
  ].join("\n");
}

async function step(adapter: ChannelAdapter, msg: Incoming): Promise<void> {
  const chatId = msg.chatId;
  const send = (text: string) => adapter.sendText(chatId, text);
  const buttons = (text: string, b: { id: string; label: string }[]) => adapter.sendButtons(chatId, text, b);

  // ---- global commands ----
  if (msg.type === "text" && /^\/(start|new|reset)\b/i.test(msg.text.trim())) {
    await clearSession(adapter.channel, chatId);
    const s: Session = { channel: adapter.channel, chatId, state: "consent", data: {} };
    await saveSession(s);
    await buttons(t("ms", "bot.welcome") + "\n" + t("en", "bot.welcome"), [
      { id: "lang:ms", label: "BM" },
      { id: "lang:en", label: "English" },
      { id: "lang:zh", label: "中文" },
    ]);
    return;
  }

  const s = await getSession(adapter.channel, chatId);
  const L: Lang = s.data.lang ?? "ms";
  const btn = msg.type === "button" ? msg.id : null;
  const text = msg.type === "text" ? msg.text.trim() : null;

  switch (s.state) {
    case "start":
      await send("👋 /start");
      return;

    case "consent": {
      if (btn?.startsWith("lang:")) {
        s.data.lang = btn.slice(5) as Lang;
        await saveSession(s);
        await buttons(t(s.data.lang, "bot.consent"), [
          { id: "consent:yes", label: t(s.data.lang, "bot.yes") },
          { id: "consent:no", label: t(s.data.lang, "bot.no") },
        ]);
      } else if (btn === "consent:yes") {
        const r = await createReport({ channel: adapter.channel, chatId, lang: L });
        await saveSession({ ...s, state: "name", reportId: r.id });
        await send(t(L, "bot.askName"));
      } else if (btn === "consent:no") {
        await clearSession(adapter.channel, chatId);
        await send(t(L, "bot.declined"));
      }
      return;
    }

    case "name": {
      if (!text) return send(t(L, "bot.askName"));
      const [traderName, ...rest] = text.split(/[,，]/).map((x) => x.trim());
      await patchProfile(s, { traderName, businessName: rest.join(", ") || undefined });
      await saveSession({ ...s, state: "business" });
      await buttons(
        t(L, "bot.askBusiness"),
        BUSINESS_TYPES.map((b) => ({ id: `biz:${b}`, label: BUSINESS_LABELS[b][L] })),
      );
      return;
    }

    case "business": {
      if (!btn?.startsWith("biz:")) return;
      await patchProfile(s, { businessType: btn.slice(4) as BusinessType });
      await saveSession({ ...s, state: "location" });
      await send(t(L, "bot.askLocation"));
      return;
    }

    case "location": {
      if (msg.type === "location") {
        // No reverse geocoding (no external calls with trader data) — still need district/state text.
        await patchProfile(s, { lat: msg.lat, lng: msg.lng });
        await send(t(L, "bot.askDistrict"));
        return;
      }
      if (!text) return send(t(L, "bot.askLocation"));
      const [district, state] = text.split(/[,，]/).map((x) => x.trim());
      await patchProfile(s, { district: district ?? "", state: state ?? "" });
      await saveSession({ ...s, state: "flags", data: { ...s.data, flagIdx: 0 } });
      await buttons(t(L, "bot.ask.hasSsm"), yesNo(L, "flag"));
      return;
    }

    case "flags": {
      if (btn !== "flag:yes" && btn !== "flag:no") return;
      const idx = s.data.flagIdx ?? 0;
      await patchProfile(s, { [FLAG_KEYS[idx]]: btn === "flag:yes" });
      const nextIdx = idx + 1;
      if (nextIdx < FLAG_KEYS.length) {
        await saveSession({ ...s, data: { ...s.data, flagIdx: nextIdx } });
        await buttons(t(L, `bot.ask.${FLAG_KEYS[nextIdx]}`), yesNo(L, "flag"));
      } else {
        await saveSession({ ...s, state: "flood_date" });
        await buttons(t(L, "bot.askFloodDate"), [
          { id: "date:0", label: t(L, "bot.today") },
          { id: "date:1", label: t(L, "bot.yesterday") },
          { id: "date:2", label: t(L, "bot.daysAgo") },
        ]);
      }
      return;
    }

    case "flood_date": {
      let date: string | null = null;
      if (btn?.startsWith("date:")) date = mytDate(Number(btn.slice(5)));
      else if (text && /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(Date.parse(text))) date = text;
      if (!date) return send(t(L, "bot.badDate"));
      await patchProfile(s, { floodDate: date });
      await saveSession({ ...s, state: "media", data: { ...s.data, mediaCount: 0 } });
      await buttons(t(L, "bot.askMedia"), [{ id: "media:done", label: t(L, "bot.done") }]);
      return;
    }

    case "media": {
      if (msg.type === "media") {
        const file = await adapter.downloadMedia(msg.ref);
        await saveMedia(s.reportId!, file, msg.kind);
        await saveSession({ ...s, data: { ...s.data, mediaCount: (s.data.mediaCount ?? 0) + 1 } });
        ackMedia(adapter, chatId, L);
        return;
      }
      if (text) {
        const r = await getReport(s.reportId!);
        await updateReport(s.reportId!, { description: [r?.description, text].filter(Boolean).join("\n") });
        return;
      }
      if (btn !== "media:done") return;
      if (!s.data.mediaCount) return send(t(L, "bot.needMedia"));
      await saveSession({ ...s, state: "analysing" });
      await send(t(L, "bot.analysing"));
      const r = await analyseReport(s.reportId!);
      await saveSession({ ...s, state: "review" });
      await buttons(reviewText(r), [{ id: "review:confirm", label: t(L, "bot.confirmAll") }]);
      return;
    }

    case "analysing":
      return send(t(L, "bot.analysing"));

    case "review": {
      const r = await getReport(s.reportId!);
      if (!r) return;
      const price = text?.match(/^(\d+)\s+(\d+(?:\.\d+)?)$/);
      const remove = text?.match(/^-(\d+)$/);
      if (price || remove) {
        const n = Number((price ?? remove)![1]) - 1;
        const item = r.items[n];
        if (!item) return send(t(L, "bot.reviewHelp"));
        const updated = await editItems(r.id, [
          price ? { itemId: item.id, confirmedUnitRm: Number(price[2]) } : { itemId: item.id, remove: true },
        ]);
        await buttons(reviewText(updated), [{ id: "review:confirm", label: t(L, "bot.confirmAll") }]);
        return;
      }
      if (btn !== "review:confirm") return send(t(L, "bot.reviewHelp"));
      const confirmed = await confirmItems(r.id, []);
      await send(aidText(confirmed));
      await saveSession({ ...s, state: "register" });
      await buttons(t(L, "bot.askRegister"), [
        { id: "reg:yes", label: t(L, "bot.ya") },
        { id: "reg:no", label: t(L, "bot.notNow") },
      ]);
      return;
    }

    case "aid":
    case "register": {
      if (btn !== "reg:yes" && btn !== "reg:no") return;
      let r = await getReport(s.reportId!);
      if (!r) return;
      if (btn === "reg:yes") {
        await updateReport(r.id, { consentAt: new Date().toISOString() });
        r = await registerReport(r.id);
      }
      const pdf = await renderReportPdf(r.id);
      await adapter.sendFile(chatId, pdf, `PulihKedai-${r.id}.pdf`);
      const base = process.env.PUBLIC_BASE_URL ?? "http://localhost:3000";
      await send(
        t(L, "bot.finished", { id: r.id, url: `${base}/report/${r.id}` }) +
          (r.notarization ? `\n${t(L, "bot.sealed")}` : ""),
      );
      await saveSession({ ...s, state: "done" });
      return;
    }

    case "done":
      return send("/new");
  }
}
