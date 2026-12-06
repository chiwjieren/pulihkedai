// Channel-agnostic state machine (BUILD-SPEC §11).
import { randomBytes } from "node:crypto";
import { lossTotal, itemValue } from "../core/aid";
import { analyseReport } from "../core/analyzer";
import { BUSINESS_LABELS, formatRm, t } from "../core/i18n";
import { downloadEvidence, listEvidence, MAX_FILE_BYTES, MAX_FILES_PER_REPORT, MAX_FRAMES, saveMedia, sha256 } from "../core/media";
import { renderReportPdf } from "../core/pdf/ReportPdf";
import { createReport, editItems, getReport, registerReport, updateReport, confirmItems } from "../core/reports";
import { getScheme } from "../core/schemes";
import { BUSINESS_TYPES, LANGS, type Lang, type Profile, type Report, type UploadKind } from "../core/types";
import { MediaDownloadError } from "./media-download-error";
import { clearSession, getSession, saveSession, type Session, type SessionData } from "./session";

type Button = { id: string; label: string };

export interface DownloadMetadata {
  fileSize?: number;
  filename?: string;
  mime?: string;
}

export interface ChannelAdapter {
  channel: "telegram";
  sendText(chatId: string, text: string): Promise<void>;
  sendButtons(chatId: string, text: string, buttons: Button[]): Promise<void>;
  sendFile(chatId: string, file: Buffer, filename: string, caption?: string): Promise<void>;
  /** Ask for the device's current location with a one-tap button (Telegram: request_location keyboard). */
  requestLocation?(chatId: string, text: string, label: string): Promise<void>;
  downloadMedia(ref: string, metadata?: DownloadMetadata): Promise<{ buffer: Buffer; mime: string; filename: string }>;
}

export type Incoming =
  | { type: "text"; chatId: string; text: string }
  | { type: "button"; chatId: string; id: string }
  | { type: "location"; chatId: string; lat: number; lng: number }
  | ({ type: "media"; chatId: string; kind: UploadKind; ref: string; caption?: string; mediaId?: string } & DownloadMetadata);

const FLAG_KEYS = ["hasSsm", "insured", "hasLoan", "salesDropped"] as const;
const ALBUM_DEBOUNCE_MS = 2000;
/** Photos/videos sent within this long after sharing the current location are stamped "on site". */
export const SITE_FIX_TTL_MS = 15 * 60 * 1000;
const MALAYSIA_STATES = [
  ["Johor", "柔佛", "柔佛州"], ["Kedah", "吉打", "吉打州"],
  ["Kelantan", "吉兰丹", "吉兰丹州"], ["Melaka", "Malacca", "马六甲"],
  ["Negeri Sembilan", "N Sembilan", "森美兰"], ["Pahang", "彭亨"],
  ["Penang", "Pulau Pinang", "槟城", "槟州"], ["Perak", "霹雳"],
  ["Perlis", "玻璃市"], ["Sabah", "沙巴"], ["Sarawak", "砂拉越", "沙捞越"],
  ["Selangor", "雪兰莪", "雪州"], ["Terengganu", "登嘉楼"],
  ["Kuala Lumpur", "KL", "WP Kuala Lumpur", "W.P. Kuala Lumpur", "Wilayah Persekutuan Kuala Lumpur", "吉隆坡"],
  ["Labuan", "WP Labuan", "W.P. Labuan", "Wilayah Persekutuan Labuan", "纳闽"],
  ["Putrajaya", "WP Putrajaya", "W.P. Putrajaya", "Wilayah Persekutuan Putrajaya", "布城"],
];
function canonicalState(value: string): string | undefined {
  const normalized = value.trim().replace(/\s+/g, " ").toLowerCase();
  return MALAYSIA_STATES.find((aliases) => aliases.some((alias) => alias.toLowerCase() === normalized))?.[0];
}
const LANG_BUTTONS = [
  { id: "lang:ms", label: "BM" },
  { id: "lang:en", label: "English" },
  { id: "lang:zh", label: "中文" },
];
const COPY = {
  askState: {
    ms: "Daerah disimpan. Negeri atau Wilayah Persekutuan mana? Contoh: Selangor atau Kelantan.",
    en: "District saved. Which Malaysian state or federal territory? For example: Selangor or Kelantan.",
    zh: "县区已保存。请填写马来西亚州属或联邦直辖区，例如：雪兰莪或吉兰丹。",
  },
  askDistrict: {
    ms: "Taip nama daerah atau bandar kedai anda sahaja. Contoh: Kajang atau Kota Bharu.",
    en: "Type your shop's district or town. For example: Kajang or Kota Bharu.",
    zh: "请输入店铺所在的县区或城镇，例如：Kajang 或 Kota Bharu。",
  },
  askLocation: {
    ms: "Di daerah atau bandar mana kedai anda? Taip nama sahaja, contohnya Kajang. Anda juga boleh hantar daerah dan negeri bersama: Kajang, Selangor.",
    en: "Which district or town is your shop in? Type its name, such as Kajang. You can also send district and state together: Kajang, Selangor.",
    zh: "店铺位于哪个县区或城镇？请输入名称，例如 Kajang。也可以一起填写县区和州属：Kajang，雪兰莪。",
  },
  askName: {
    ms: "Taip nama anda dan nama kedai, dipisahkan oleh koma. Contoh, Sample: Mei, Sample: Kedai Mei.",
    en: "Type your name and shop name, separated by a comma. Example: Sample: Mei, Sample: Mei Grocery.",
    zh: "请输入姓名和店名，用逗号分隔。例如：Sample: Mei，Sample: Mei 杂货店。",
  },
  askMedia: {
    ms: "Hantar gambar, video pendek atau nota suara. Maksimum 10 fail, 20 MB setiap fail. Anda juga boleh taip penerangan. Tekan Selesai apabila semua fail dihantar.\n\n✅ Supaya gambar anda Disahkan:\n• Di kedai sekarang? Tekan 📍 Kongsi lokasi semasa, kemudian ambil gambar dalam 15 minit.\n• Gambar lama dari galeri? Hantar sebagai FAIL (📎 → Fail) supaya masa dan lokasi rakaman disimpan.",
    en: "Send photos, a short video or a voice note. Limit 10 files, 20 MB each. You can also type a description. Tap Done when all files are sent.\n\n✅ To get your photos Verified:\n• At the shop now? Tap 📍 Share current location, then take photos within 15 minutes.\n• Older photos from your gallery? Send them as a FILE (📎 → File) so their capture time and location are kept.",
    zh: "请发送照片、短视频或语音。最多 10 个文件，每个不超过 20 MB，也可以输入文字说明。发完后点击「完成」。\n\n✅ 让照片获得「已验证」：\n• 现在在店里？点击 📍 分享当前位置，然后在 15 分钟内拍照。\n• 相册里的旧照片？请以「文件」形式发送（📎 → 文件），以保留拍摄时间和地点。",
  },
  shareLocation: { ms: "📍 Kongsi lokasi semasa", en: "📍 Share current location", zh: "📍 分享当前位置" },
  shareLocationHint: {
    ms: "Tekan butang di bawah untuk berkongsi lokasi semasa anda.",
    en: "Tap the button below to share your current location.",
    zh: "点击下方按钮分享您的当前位置。",
  },
  siteSaved: {
    ms: "📍 Lokasi diterima. Gambar dan video yang dihantar dalam 15 minit akan ditanda \"diambil di lokasi\". Ambil gambar sekarang.",
    en: "📍 Location received. Photos and videos sent in the next 15 minutes are marked \"taken on site\". Take your photos now.",
    zh: "📍 已收到位置。15 分钟内发送的照片和视频会标记为「现场拍摄」。请现在拍照。",
  },
  twoDaysAgo: { ms: "2 hari lepas", en: "2 days ago", zh: "2 天前" },
  tooMany: {
    ms: "Anda sudah menghantar 10 fail. Tekan Selesai untuk teruskan.",
    en: "You’ve sent 10 files. Tap Done to continue.",
    zh: "您已发送 10 个文件。请点击「完成」继续。",
  },
  tooLarge: {
    ms: "Fail terlalu besar. Hantar fail yang tidak melebihi 20 MB.",
    en: "This file is too large. Please send a file of 20 MB or less.",
    zh: "文件太大。请发送不超过 20 MB 的文件。",
  },
  mediaFailed: {
    ms: "Fail ini tidak dapat disimpan. Sila hantar semula.",
    en: "This file could not be saved. Please send it again.",
    zh: "此文件保存失败。请重新发送。",
  },
  mediaUncertain: {
    ms: "Status fail belum dapat disahkan. Taip /resume untuk semak semula.",
    en: "The upload status is still unknown. Type /resume to check again.",
    zh: "暂时无法确认上传状态。请输入 /resume 重新检查。",
  },
  mediaWaiting: {
    ms: "Fail baharu ini belum diproses. Taip /resume untuk menyemak muat naik sebelumnya, kemudian hantar semula fail ini.",
    en: "This new file was not processed. Type /resume to check the earlier upload, then resend this file.",
    zh: "这份新文件尚未处理。请输入 /resume 检查上一份文件的上传状态，然后重新发送这份文件。",
  },
  mediaIncomplete: {
    ms: "Fail asal disimpan, tetapi bingkai gambar atau video belum dapat disahkan lengkap. Analisis dihentikan. Taip /resume untuk semak semula selepas pemulihan, atau /new untuk mula semula dan hantar fail sekali lagi.",
    en: "The original file is saved, but its photo or video frames could not be confirmed complete. Analysis is blocked. Type /resume to check again after recovery, or /new to start again and resend your files.",
    zh: "原始文件已保存，但无法确认照片或视频画面已完整保存。分析已暂停。恢复后请输入 /resume 重新检查，或输入 /new 重新开始并再次发送文件。",
  },
  analysisFailed: {
    ms: "Analisis belum dapat disiapkan. Fail anda masih disimpan. Tekan Selesai untuk cuba lagi.",
    en: "Analysis could not finish. Your files are still saved. Tap Done to try again.",
    zh: "分析未能完成。文件已保存，请点击「完成」重试。",
  },
  deliveryFailed: {
    ms: "Penghantaran belum selesai. Tekan Cuba lagi.",
    en: "Delivery did not finish. Tap Retry to continue.",
    zh: "发送未完成。请点击「重试」。",
  },
  retry: { ms: "Cuba lagi", en: "Retry", zh: "重试" },
  unitPrice: { ms: "seunit", en: "per unit", zh: "每单位" },
  destroyed: { ms: "Musnah", en: "Destroyed", zh: "全损" },
  damaged: { ms: "Rosak", en: "Damaged", zh: "损坏" },
  salvageable: { ms: "Boleh diselamatkan", en: "Salvageable", zh: "可挽救" },
} satisfies Record<string, Record<Lang, string>>;

const store = {
  analyseReport, clearSession, confirmItems, createReport, editItems, getReport, getSession,
  downloadEvidence, listEvidence, registerReport, renderReportPdf, saveMedia, saveSession, updateReport,
};

function withScope(id: string, scope?: string) {
  return scope ? id + "~" + scope : id;
}

function mytDate(daysAgo = 0): string {
  return new Date(Date.now() + 8 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

function isFloodDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-") || value > mytDate()) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function reviewText(report: Report): string {
  const lang = report.lang;
  const lines = report.items.map((item, index) => {
    const draft = item.confirmedUnitRm === null ? "*" : "";
    const price = formatRm(item.confirmedUnitRm ?? item.estUnitRm);
    const frames = item.evidenceFrames.length ? " [Frame " + item.evidenceFrames.join(", ") + "]" : "";
    return [
      (index + 1) + ". " + item.name + " — " + item.qty + " " + item.unit,
      COPY[item.condition][lang],
      price + draft + " " + COPY.unitPrice[lang] + " = " + formatRm(itemValue(item)) + frames,
    ].join(", ");
  });
  return [
    report.analyzer === "mock" ? t(lang, "bot.simulated") : null,
    report.summary,
    report.waterLevelCm != null ? t(lang, "label.waterLevel") + ": ~" + report.waterLevelCm + " cm" : null,
    "",
    ...lines,
    "",
    t(lang, "label.total") + ": " + formatRm(lossTotal(report.items)),
    t(lang, "bot.reviewHelp"),
  ].filter((line) => line != null).join("\n");
}

export function aidText(report: Report): string {
  const lang = report.lang;
  const icon = { likely: "🟢", maybe: "🟡", not_eligible: "⚪" } as const;
  return [
    t(lang, "label.aid"),
    ...report.aid.map((match) => {
      const scheme = getScheme(match.schemeId);
      const source = match.sourceUrl || scheme?.sourceNote;
      const amount = match.estAmountRm != null ? " (~" + formatRm(match.estAmountRm) + ")" : "";
      return [
        icon[match.eligibility] + " " + (scheme?.name[lang] ?? match.schemeId) + " — " +
          t(lang, `eligibility.${match.eligibility}`) + amount,
        match.reason,
        "ℹ️ " + match.statusFlag,
        source ? t(lang, "label.source") + " · " + source : null,
        match.missingDocs.length ? "📎 " + match.missingDocs.join(", ") : null,
      ].filter(Boolean).join("\n");
    }),
  ].join("\n\n");
}

export function createFlow(core: typeof store = store) {
  const queues = new Map<string, Promise<void>>();
  const albums = new Map<string, { timer: NodeJS.Timeout; count: number }>();

  function cancelAlbum(key: string) {
    const album = albums.get(key);
    if (album) clearTimeout(album.timer);
    albums.delete(key);
    return album?.count ?? 0;
  }

  function enqueue(key: string, task: () => Promise<void>): Promise<void> {
    const next = (queues.get(key) ?? Promise.resolve()).then(task, task).finally(() => {
      if (queues.get(key) === next) queues.delete(key);
    });
    queues.set(key, next);
    return next;
  }

  function acknowledgeMedia(key: string, session: Session, adapter: ChannelAdapter) {
    const count = cancelAlbum(key) + 1;
    const timer = setTimeout(() => {
      void enqueue(key, async () => {
        if (albums.get(key)?.timer !== timer) return;
        albums.delete(key);
        const current = await core.getSession(adapter.channel, session.chatId);
        if (current.state !== "media" || current.reportId !== session.reportId) return;
        const lang = session.data.lang ?? "ms";
        await adapter.sendButtons(session.chatId, t(lang, "bot.received", { n: count }), [
          { id: withScope("media:done", session.data.callbackScope), label: t(lang, "bot.done") },
        ]);
      }).catch(() => console.error("[bot] Album acknowledgement failed"));
    }, ALBUM_DEBOUNCE_MS);
    timer.unref();
    albums.set(key, { timer, count });
  }

  async function step(key: string, adapter: ChannelAdapter, msg: Incoming): Promise<void> {
    const { chatId } = msg;
    const send = (message: string) => adapter.sendText(chatId, message);
    const text = msg.type === "text" ? msg.text.trim() : "";
    const command = text.match(/^\/(start|new|reset|resume)(?:@\w+)?(?:\s|$)/i)?.[1]?.toLowerCase();
    const session: Session = command && command !== "resume"
      ? { channel: adapter.channel, chatId, state: "start", data: { callbackScope: randomBytes(6).toString("hex") } }
      : await core.getSession(adapter.channel, chatId);
    if (command && command !== "resume") {
      cancelAlbum(key);
      await core.saveSession(session);
    } else if (!session.data.callbackScope) {
      session.data.callbackScope = randomBytes(6).toString("hex");
      await core.saveSession(session);
    }

    const lang = session.data.lang ?? "ms";
    const scoped = (id: string) => withScope(id, session.data.callbackScope);
    const clicked = (id: string) => msg.type === "button" && msg.id === scoped(id);
    const buttons = (message: string, choices: Button[]) =>
      adapter.sendButtons(chatId, message, choices.map((choice) => ({ ...choice, id: scoped(choice.id) })));
    const save = async (state: Session["state"], patch: Partial<SessionData> = {}) => {
      const data = { ...session.data, ...patch };
      await core.saveSession({ ...session, state, data });
      session.data = data;
    };
    const welcome = () => buttons(LANGS.map((language) => t(language, "bot.welcome")).join("\n"), LANG_BUTTONS);
    const consent = (language: Lang) => buttons(t(language, "bot.consent"), [
      { id: "consent:yes", label: t(language, "bot.yes") },
      { id: "consent:no", label: t(language, "bot.no") },
    ]);
    const businesses = () => buttons(t(lang, "bot.askBusiness"), BUSINESS_TYPES.map((business) => ({
      id: "biz:" + business, label: BUSINESS_LABELS[business][lang],
    })));
    const flagQuestion = (flag: (typeof FLAG_KEYS)[number]) => buttons(t(lang, `bot.ask.${flag}`), [
      { id: "flag:" + flag + ":yes", label: t(lang, "bot.ya") },
      { id: "flag:" + flag + ":no", label: t(lang, "bot.tidak") },
    ]);
    const floodDate = (message = t(lang, "bot.askFloodDate")) => buttons(message, [
      { id: "date:0", label: t(lang, "bot.today") },
      { id: "date:1", label: t(lang, "bot.yesterday") },
      { id: "date:2", label: COPY.twoDaysAgo[lang] },
    ]);
    const media = (message = COPY.askMedia[lang]) => buttons(message, [
      { id: "media:done", label: t(lang, "bot.done") },
    ]);
    const askSite = () => adapter.requestLocation?.(chatId, COPY.shareLocationHint[lang], COPY.shareLocation[lang]);
    const liveFix = () => {
      const fix = session.data.siteFix;
      return fix && Date.now() - fix.at <= SITE_FIX_TTL_MS ? { lat: fix.lat, lng: fix.lng, source: "site" as const } : undefined;
    };
    // The saved report produces the same callback after a restart. Any change to the
    // displayed review makes an older confirmation button stale.
    const reviewAction = (summary: string) => "review:confirm~" + sha256(Buffer.from(summary)).slice(0, 12);
    const review = (report: Report) => {
      const summary = reviewText(report);
      return buttons(summary, [{ id: reviewAction(summary), label: t(lang, "bot.confirmAll") }]);
    };
    const registration = async (report: Report) => {
      await send(aidText(report));
      await buttons(t(lang, "bot.askRegister"), [
        { id: "reg:yes", label: t(lang, "bot.ya") },
        { id: "reg:no", label: t(lang, "bot.notNow") },
      ]);
    };

    if (session.state === "start" || session.state === "consent") {
      const language = LANGS.find((option) => clicked("lang:" + option));
      if (language) {
        await save("consent", { lang: language });
        return consent(language);
      }
      if (session.state === "start" || !session.data.lang) return welcome();
      if (clicked("consent:no")) {
        await core.clearSession(adapter.channel, chatId);
        return send(t(lang, "bot.declined"));
      }
      if (!clicked("consent:yes")) return consent(lang);
      const created = await core.createReport({ channel: adapter.channel, chatId, lang });
      await core.saveSession({ ...session, state: "name", reportId: created.id });
      return send(COPY.askName[lang]);
    }

    const reportId = session.reportId;
    if (!reportId) throw new Error("Missing conversation report");
    const loadReport = async () => {
      const report = await core.getReport(reportId);
      if (!report) throw new Error("Missing report");
      return report;
    };
    const patchProfile = async (patch: Partial<Profile>) => {
      const report = await loadReport();
      await core.updateReport(reportId, { profile: { ...report.profile, ...patch } });
    };
    const appendDescription = async (addition: string) => {
      if (!addition) return;
      const report = await loadReport();
      await core.updateReport(reportId, { description: [report.description, addition].filter(Boolean).join("\n") });
    };
    const originals = async () => (await core.listEvidence(reportId)).filter((entry) => entry.kind !== "frame");
    const finishMedia = async (pending: NonNullable<SessionData["pendingMedia"]>, saved: boolean) => {
      const ids = session.data.mediaIds ?? [];
      // Persist the full description so replay can safely apply the same write.
      if (saved && pending.description !== undefined) {
        await core.updateReport(reportId, { description: pending.description });
      }
      await save("media", { pendingMedia: undefined, mediaIds: saved ? [...ids, pending.id] : ids });
      if (saved) acknowledgeMedia(key, session, adapter);
    };
    const reconcileMedia = async (pending: NonNullable<SessionData["pendingMedia"]>) => {
      try {
        const evidence = await core.listEvidence(reportId);
        const copies = evidence.filter((entry) => entry.kind !== "frame" && entry.sha256 === pending.digest);
        const saved = copies.length > pending.priorCopies;
        if (saved) {
          const kind = pending.kind ?? copies[0].kind;
          if (kind !== "voice" && pending.requiresFrame !== false) {
            // Originals commit before frame work. An original alone cannot prove completion.
            // Video duration and expected frame count are unknown here, so even some
            // frames cannot establish that an interrupted video upload finished.
            if (kind === "video") return "incomplete";
            let framedCopies = 0;
            for (const original of copies) {
              const frames = evidence.filter((entry) => entry.kind === "frame" && entry.parentId === original.id);
              for (const frame of frames) {
                try {
                  // Frame rows are claimed before uploading bytes. Confirm the object,
                  // including its hash, before treating an interrupted photo as saved.
                  if (sha256(await core.downloadEvidence(frame)) === frame.sha256) {
                    framedCopies++;
                    break;
                  }
                } catch {
                  // An absent object keeps the receipt pending for /resume.
                }
              }
            }
            if (framedCopies <= pending.priorCopies) return "incomplete";
          }
        }
        await finishMedia(pending, saved);
        return saved ? "saved" : "missing";
      } catch {
        console.error("[bot] Media upload status could not be reconciled");
        return "unknown";
      }
    };

    const analyse = async (report: Report) => {
      let analysed = report;
      if (report.status === "draft") {
        await send(t(lang, "bot.analysing")).catch(() => console.error("[bot] Analysis notice failed"));
        try {
          analysed = await core.analyseReport(reportId);
        } catch {
          console.error("[bot] Analysis failed");
          await save("media");
          return media(COPY.analysisFailed[lang]);
        }
      }
      if (analysed.status === "confirmed" || analysed.status === "registered") {
        await save("register");
        return registration(analysed);
      }
      await save("review");
      return review(analysed);
    };

    const deliver = async (state: "deliver_pdf" | "deliver_link", decision?: Session["data"]["registration"]) => {
      try {
        let report = await loadReport();
        if (state === "deliver_pdf") {
          if (decision === "accepted" && report.status !== "registered") {
            if (report.status !== "confirmed") throw new Error("Report values must be confirmed");
            if (!report.consentAt) report = await core.updateReport(reportId, { consentAt: new Date().toISOString() });
            report = await core.registerReport(reportId);
          }
          const pdf = await core.renderReportPdf(reportId);
          await adapter.sendFile(chatId, pdf, "PulihKedai-" + reportId + ".pdf");
          await save("deliver_link", { registration: decision });
        }
        const base = (process.env.PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
        const link = t(lang, "bot.finished", { id: reportId, url: base + "/report/" + reportId });
        await send(link + (report.notarization ? "\n" + t(lang, "bot.sealed") : ""));
        await save("done", { registration: decision });
      } catch {
        console.error("[bot] Report delivery failed");
        await buttons(COPY.deliveryFailed[lang], [{ id: "delivery:retry", label: COPY.retry[lang] }]);
      }
    };

    switch (session.state) {
      case "name": {
        const [traderName, ...rest] = text.split(/[,，]/).map((part) => part.trim());
        const businessName = rest.join(", ");
        if (command || !traderName || traderName.length > 120 || businessName.length > 120) {
          return send(COPY.askName[lang]);
        }
        await patchProfile({ traderName, businessName: businessName || undefined });
        await save("business");
        return businesses();
      }

      case "business": {
        const businessType = BUSINESS_TYPES.find((option) => clicked("biz:" + option));
        if (!businessType) return businesses();
        await patchProfile({ businessType });
        await save("location");
        return send(COPY.askLocation[lang]);
      }

      case "location":
      case "location_state":
      case "location_district": {
        const prompt = () => send(session.state === "location_state" ? COPY.askState[lang]
          : session.state === "location_district" ? COPY.askDistrict[lang] : COPY.askLocation[lang]);
        if (command) return prompt();
        if (msg.type === "location") {
          if (!Number.isFinite(msg.lat) || !Number.isFinite(msg.lng) || Math.abs(msg.lat) > 90 || Math.abs(msg.lng) > 180) {
            return prompt();
          }
          await patchProfile({ lat: msg.lat, lng: msg.lng });
          return prompt();
        }
        const parts = text.split(/[,，]/).map((part) => part.trim());
        if (parts.length === 2) {
          const [district, stateInput] = parts;
          const state = canonicalState(stateInput);
          if (!district || district.length > 60 || !state) return prompt();
          await patchProfile({ district, state });
        } else if (parts.length === 1 && text && text.length <= 60 && msg.type === "text") {
          const state = canonicalState(text);
          if (session.state === "location_state") {
            if (!state) return prompt();
            await patchProfile({ state });
          } else if (session.state === "location_district") {
            await patchProfile({ district: text });
          } else if (state) {
            await patchProfile({ state });
            await save("location_district");
            return send(COPY.askDistrict[lang]);
          } else {
            await patchProfile({ district: text });
            await save("location_state");
            return send(COPY.askState[lang]);
          }
        } else {
          return prompt();
        }
        await save("flags", { flagIdx: 0 });
        return flagQuestion(FLAG_KEYS[0]);
      }

      case "flags": {
        const index = session.data.flagIdx ?? 0;
        const flag = FLAG_KEYS[index] ?? FLAG_KEYS[0];
        const prefix = "flag:" + flag;
        const yes = clicked(prefix + ":yes");
        if (!yes && !clicked(prefix + ":no")) return flagQuestion(flag);
        await patchProfile({ [flag]: yes });
        const next = FLAG_KEYS[index + 1];
        if (next) {
          await save("flags", { flagIdx: index + 1 });
          return flagQuestion(next);
        }
        await save("flood_date");
        return floodDate();
      }

      case "flood_date": {
        const relative = [0, 1, 2].find((offset) => clicked("date:" + offset));
        if (command === "resume") return floodDate();
        const date = relative === undefined ? text : mytDate(relative);
        if (!isFloodDate(date)) return floodDate(t(lang, "bot.badDate"));
        await patchProfile({ floodDate: date });
        await save("media");
        await media();
        return askSite();
      }

      case "media": {
        const pending = session.data.pendingMedia;
        const recovery = pending && await reconcileMedia(pending);
        if (recovery === "incomplete") return media(COPY.mediaIncomplete[lang]);
        if (recovery === "unknown") {
          const newFile = msg.type === "media" && (msg.mediaId ?? msg.ref) !== pending?.id;
          return media(newFile ? COPY.mediaWaiting[lang] : COPY.mediaUncertain[lang]);
        }
        if (recovery === "missing" && msg.type !== "media") return media(COPY.mediaFailed[lang]);
        if (msg.type === "location") {
          if (!Number.isFinite(msg.lat) || !Number.isFinite(msg.lng) || Math.abs(msg.lat) > 90 || Math.abs(msg.lng) > 180) {
            return askSite();
          }
          await save("media", { siteFix: { lat: msg.lat, lng: msg.lng, at: Date.now() } });
          return media(COPY.siteSaved[lang]);
        }
        if (msg.type === "media") {
          const mediaId = msg.mediaId ?? msg.ref;
          if (session.data.mediaIds?.includes(mediaId)) return;
          if ((msg.fileSize ?? 0) > MAX_FILE_BYTES) return media(COPY.tooLarge[lang]);
          const existing = await originals();
          if (existing.length >= MAX_FILES_PER_REPORT) return media(COPY.tooMany[lang]);
          let file: Awaited<ReturnType<ChannelAdapter["downloadMedia"]>>;
          try {
            file = await adapter.downloadMedia(msg.ref, msg);
          } catch (error) {
            console.error("[bot] Media download failed");
            return media(error instanceof MediaDownloadError && error.reason === "too_large"
              ? COPY.tooLarge[lang]
              : COPY.mediaFailed[lang]);
          }
          if (file.buffer.byteLength > MAX_FILE_BYTES) return media(COPY.tooLarge[lang]);
          if (file.buffer.byteLength === 0) return media(COPY.mediaFailed[lang]);
          const digest = sha256(file.buffer);
          const caption = msg.caption?.trim() || undefined;
          // A resend has its own message ID. This match applies only to the
          // upload that was just confirmed by recovery.
          if (recovery === "saved" && pending?.digest === digest && pending.caption === caption) {
            await save("media", { mediaIds: [...(session.data.mediaIds ?? []), mediaId] });
            return;
          }
          const description = caption ? [(await loadReport()).description, caption].filter(Boolean).join("\n") : undefined;
          const receipt = {
            id: mediaId, digest, caption, description,
            kind: msg.kind,
            requiresFrame: msg.kind !== "voice" &&
              (await core.listEvidence(reportId)).filter((entry) => entry.kind === "frame").length < MAX_FRAMES,
            priorCopies: existing.filter((entry) => entry.sha256 === digest).length,
          };
          await save("media", { pendingMedia: receipt });
          try {
            await core.saveMedia(reportId, file, msg.kind, msg.kind === "voice" ? undefined : liveFix());
          } catch {
            console.error("[bot] Media upload failed");
            const result = await reconcileMedia(receipt);
            if (result === "saved") return;
            if (result === "incomplete") return media(COPY.mediaIncomplete[lang]);
            return media(result === "missing" ? COPY.mediaFailed[lang] : COPY.mediaUncertain[lang]);
          }
          await finishMedia(receipt, true);
          return;
        }
        if (clicked("media:done")) {
          if (!(await originals()).length) return media(t(lang, "bot.needMedia"));
          cancelAlbum(key);
          await save("analysing");
          return analyse(await loadReport());
        }
        if (text && !command) return appendDescription(text);
        return media();
      }

      case "analysing":
        cancelAlbum(key);
        return analyse(await loadReport());

      case "review": {
        const report = await loadReport();
        if (report.status === "confirmed" || report.status === "registered" ||
            (report.status === "analysed" && clicked(reviewAction(reviewText(report))))) {
          const confirmed = report.status === "analysed" ? await core.confirmItems(reportId, []) : report;
          await save("register");
          return registration(confirmed);
        }
        const price = text.match(/^(\d+)\s+(\d+(?:\.\d+)?)$/);
        const remove = text.match(/^-(\d+)$/);
        const index = Number((price ?? remove)?.[1]) - 1;
        const amount = price ? Number(price[2]) : undefined;
        const item = report.items[index];
        if (!item || (amount !== undefined && (!Number.isFinite(amount) || amount > Number.MAX_SAFE_INTEGER))) {
          return review(report);
        }
        return review(await core.editItems(reportId, [
          price ? { itemId: item.id, confirmedUnitRm: amount } : { itemId: item.id, remove: true },
        ]));
      }

      case "aid":
      case "register": {
        if (!clicked("reg:yes") && !clicked("reg:no")) return registration(await loadReport());
        const decision = clicked("reg:yes") ? "accepted" : "declined";
        await save("deliver_pdf", { registration: decision });
        return deliver("deliver_pdf", decision);
      }

      case "deliver_pdf":
      case "deliver_link":
        return deliver(session.state, session.data.registration);

      case "done":
        return send("/new");
    }
  }

  return function handleIncoming(adapter: ChannelAdapter, msg: Incoming): Promise<void> {
    const key = adapter.channel + ":" + msg.chatId;
    return enqueue(key, async () => {
      try {
        await step(key, adapter, msg);
      } catch {
        console.error("[bot] Conversation step failed");
        const session = await core.getSession(adapter.channel, msg.chatId).catch(() => null);
        await adapter.sendText(msg.chatId, t(session?.data.lang ?? "ms", "bot.error")).catch(() => {});
      }
    });
  };
}

export const handleIncoming = createFlow();
