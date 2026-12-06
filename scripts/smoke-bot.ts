import assert from "node:assert/strict";
import { test } from "node:test";
import { matchAid } from "../src/core/aid";
import { sha256 } from "../src/core/media";
import { getScheme } from "../src/core/schemes";
import { EMPTY_PROFILE, type Evidence, type ItemEdit, type Lang, type Report } from "../src/core/types";
import { aidText, createFlow, type ChannelAdapter, type Incoming } from "../src/bot/flow";
import type { Session } from "../src/bot/session";

const chatId = "sample-chat";
const sampleDate = "2024-02-29";
const lossItem: Report["items"][number] = {
  id: "sample-item",
  name: "Sample: Rice",
  category: "stock",
  qty: 2,
  unit: "bag",
  condition: "destroyed",
  estUnitRm: 4,
  confirmedUnitRm: null,
  confidence: "low",
  source: "seen",
  evidenceFrames: [1],
};

function fakeFlow() {
  let session: Session = { chatId, channel: "telegram", state: "start", data: {} };
  let report: Report | undefined;
  const messages: Array<{ text: string; buttons?: { id: string; label: string }[] }> = [];
  const evidence: Evidence[] = [];
  const uploads: string[] = [];
  const downloads: string[] = [];
  const lives: unknown[] = [];
  const locationRequests: string[] = [];
  const count = { create: 0, register: 0, analyse: 0, deliver: 0 };
  const fail = {
    analyse: false, pdf: false, send: false, uploadResponse: false, uploadLookup: false,
    frame: false, frameMissing: false, frameTampered: false,
  };
  const hooks: { onAlbum?: () => Promise<void> } = {};
  const core = {
    async getSession() { return structuredClone(session); },
    async saveSession(next: Session) { session = structuredClone(next); },
    async clearSession() { session = { chatId, channel: "telegram", state: "start", data: {} }; },
    async createReport(input: Pick<Report, "channel" | "chatId" | "lang">): Promise<Report> {
      count.create++;
      report = {
        ...input, id: `PK-SAMPLE-${count.create}`, status: "draft", profile: { ...EMPTY_PROFILE },
        items: [], aid: [], flags: [], description: "", createdAt: sampleDate, updatedAt: sampleDate,
      };
      return report;
    },
    async getReport(id: string) { return report?.id === id ? report : null; },
    async updateReport(id: string, patch: Partial<Report>) {
      assert.ok(report?.id === id);
      report = { ...report, ...patch };
      return report;
    },
    async listEvidence() {
      if (fail.uploadLookup && evidence.length) throw new Error("sample evidence lookup unavailable");
      return evidence;
    },
    async downloadEvidence(entry: Evidence) {
      if (fail.frameMissing) throw new Error("Sample: frame object missing");
      return Buffer.from(fail.frameTampered ? "Sample: changed frame bytes" : entry.storagePath);
    },
    async saveMedia(id: string, file: { filename: string; mime: string; buffer: Buffer }, kind: Evidence["kind"], live?: unknown) {
      uploads.push(file.filename);
      lives.push(live);
      const original: Evidence = {
        reportId: id, id: `evidence-${uploads.length}`, kind, storagePath: file.filename,
        sha256: sha256(file.buffer), sizeKb: 1, mime: file.mime, receivedAt: sampleDate,
      };
      evidence.push(original);
      const entries = [original];
      if (fail.frame) throw new Error("Sample: frame upload failed after original committed");
      if (kind !== "voice") {
        const frame: Evidence = { ...original, kind: "frame", frameIndex: uploads.length, parentId: original.id };
        evidence.push(frame);
        entries.push(frame);
      }
      if (fail.uploadResponse) throw new Error("sample connection lost after upload committed");
      return entries;
    },
    async analyseReport(id: string) {
      count.analyse++;
      if (fail.analyse) throw new Error("sample analyser failure");
      return core.updateReport(id, { analyzer: "mock", items: [lossItem], status: "analysed" });
    },
    async editItems(id: string, edits: ItemEdit[]) {
      assert.ok(report?.id === id);
      const items = report.items.flatMap((item) => {
        const edit = edits.find((entry) => entry.itemId === item.id);
        if (edit?.remove) return [];
        return [{ ...item, confirmedUnitRm: edit?.confirmedUnitRm ?? item.confirmedUnitRm }];
      });
      return core.updateReport(id, { items });
    },
    async confirmItems(id: string) {
      assert.ok(report?.id === id);
      const items = report.items.map((item) => ({ ...item, confirmedUnitRm: item.confirmedUnitRm ?? item.estUnitRm }));
      return core.updateReport(id, { status: "confirmed", items, aid: matchAid(report.profile, items, report.lang) });
    },
    async registerReport(id: string) {
      assert.ok(report?.id === id && report.consentAt && report.status === "confirmed");
      count.register++;
      return core.updateReport(id, { status: "registered", registeredAt: sampleDate });
    },
    async renderReportPdf(id: string) {
      assert.ok(report?.id === id);
      return Buffer.from("%PDF sample");
    },
  };
  const adapter: ChannelAdapter = {
    channel: "telegram",
    async sendText(_chatId, text) {
      messages.push({ text });
      if (fail.send) throw new Error("sample send failure");
    },
    async sendButtons(_chatId, text, buttons) {
      messages.push({ text, buttons });
      if (text.startsWith("Received")) await hooks.onAlbum?.();
      if (fail.send) throw new Error("sample send failure");
    },
    async requestLocation(_chatId, _text, label) {
      locationRequests.push(label);
    },
    async sendFile(_chatId, pdf, filename) {
      assert.ok(pdf.toString().startsWith("%PDF"));
      assert.match(filename, /^PulihKedai-.+\.pdf$/);
      if (fail.pdf) throw new Error("sample PDF delivery failure");
      count.deliver++;
    },
    async downloadMedia(ref) {
      downloads.push(ref);
      return { filename: ref, mime: "image/jpeg", buffer: ref === "actual-large" ? Buffer.alloc(21 * 1024 * 1024) : Buffer.from(ref) };
    },
  };
  let handle = createFlow(core);
  const receive = (msg: Incoming) => handle(adapter, msg);
  const text = (value: string) => receive({ chatId, type: "text", text: value });
  const click = (id: string) => receive({ chatId, type: "button", id });
  const action = (prefix: string) => {
    const button = messages.at(-1)?.buttons?.find(({ id }) => id === prefix || id.startsWith(`${prefix}~`));
    assert.ok(button, `Missing ${prefix} on most recent prompt`);
    return button.id;
  };
  const choose = (prefix: string) => click(action(prefix));
  const sendMedia = (options: Partial<Extract<Incoming, { type: "media" }>> = {}) =>
    receive({ chatId, type: "media", kind: "photo", ref: "sample-photo", ...options });

  async function reachLocation(lang: Lang) {
    await text("/start");
    await choose(`lang:${lang}`);
    await choose("consent:yes");
    await text("Sample: Mei，Sample: Grocer");
    await choose("biz:runcit");
  }
  async function reachMedia(lang: Lang) {
    await reachLocation(lang);
    await text("Kuala Selangor, Selangor");
    for (const key of ["hasSsm", "insured", "hasLoan", "salesDropped"]) await choose(`flag:${key}:yes`);
    await text(sampleDate);
  }

  return {
    get session() { return session; }, get report() { return report; },
    fail, hooks, count, messages, uploads, downloads, lives, locationRequests, action, choose, click, text, receive, sendMedia, reachMedia, reachLocation,
    restoreFrame() {
      const original = evidence.find((entry) => entry.kind !== "frame");
      assert.ok(original);
      evidence.push({ ...original, id: "Sample: repaired-frame", kind: "frame", frameIndex: 1, parentId: original.id });
    },
    restart(state = session.state) { session.state = state; handle = createFlow(core); },
  };
}

test("aid display gives both the verbatim status and a citation", () => {
  const profile = { ...EMPTY_PROFILE, state: "Selangor" };
  const aid = matchAid(profile, [lossItem], "en");
  const report: Report = {
    id: "PK-SAMPLE", channel: "telegram", lang: "en", status: "confirmed", profile,
    description: "", items: [lossItem], flags: [], aid, createdAt: sampleDate, updatedAt: sampleDate,
  };
  const display = aidText(report);
  for (const match of aid) {
    assert.ok(display.includes(match.statusFlag));
    const source = match.sourceUrl || getScheme(match.schemeId)?.sourceNote;
    assert.ok(source && display.includes(source));
  }
});

test("language and consent are separate; invalid inputs and stale flags cannot advance", async () => {
  const c = fakeFlow();
  await c.text("/start");
  await c.click("lang:de");
  await c.click("consent:yes");
  assert.equal(c.count.create, 0);
  await c.choose("lang:zh");
  const declined = c.action("consent:no");
  await c.click(declined);
  assert.equal(c.count.create, 0);
  await c.text("/start");
  await c.choose("lang:en");
  await c.click(declined);
  assert.equal(c.session.state, "consent");
  await c.choose("consent:yes");
  assert.equal(c.report?.consentAt, undefined);
  await c.text(" , Sample: Grocer");
  assert.equal(c.session.state, "name");
  await c.text("Sample: Mei, Sample: Grocer");
  await c.click("biz:unknown");
  assert.equal(c.session.state, "business");
  await c.choose("biz:runcit");
  await c.receive({ type: "location", chatId, lat: 3.3, lng: 101.2 });
  await c.text("Kuala Selangor");
  assert.equal(c.session.state, "location_state");
  await c.text("Kuala Selangor，Selangor");
  const first = c.action("flag:hasSsm:yes");
  await c.click(first);
  await c.click(first);
  await c.choose("flag:insured:no");
  await c.choose("flag:hasLoan:no");
  await c.choose("flag:salesDropped:yes");
  await c.click("date:500");
  await c.text("2025-02-29");
  await c.text("9999-12-31");
  assert.equal(c.session.state, "flood_date");
  await c.text(sampleDate);
  assert.equal(c.session.state, "media");
  assert.equal(c.report?.profile.lat, 3.3);
  assert.equal(c.report?.profile.hasSsm, true);
  assert.equal(c.report?.profile.insured, false);
  assert.equal(c.report?.profile.floodDate, sampleDate);
});

test("district and state can arrive separately, together, state first or after GPS", async () => {
  for (const [district, state] of [["Kajang", "selangor"], ["Kota Bharu", "Kelantan"]]) {
    const c = fakeFlow();
    await c.reachLocation("ms");
    await c.text(district);
    assert.equal(c.session.state, "location_state");
    c.restart();
    await c.text("/resume");
    assert.equal(c.report?.profile.district, district);
    await c.text("not a state");
    assert.equal(c.session.state, "location_state");
    await c.text(state);
    assert.equal(c.session.state, "flags");
    assert.equal(c.report?.profile.state, state === "selangor" ? "Selangor" : state);
  }
  const c = fakeFlow();
  await c.reachLocation("en");
  await c.text("Kelantan");
  assert.equal(c.session.state, "location_district");
  await c.text("/resume");
  await c.text("Kota Bharu");
  assert.equal(c.session.state, "flags");
  assert.equal(c.report?.profile.state, "Kelantan");
  const gps = fakeFlow();
  await gps.reachLocation("zh");
  await gps.receive({ type: "location", chatId, lat: 3.3, lng: 101.2 });
  await gps.text("/resume");
  await gps.text("Kajang，雪兰莪");
  assert.equal(gps.session.state, "flags");
  assert.equal(gps.report?.profile.state, "Selangor");
  assert.equal(gps.report?.profile.district, "Kajang");
  assert.equal(gps.report?.profile.lat, 3.3);
  assert.equal(gps.report?.profile.lng, 101.2);
});

test("BM upload limits, serial frame order, replay and failed analysis recovery", async () => {
  const c = fakeFlow();
  await c.reachMedia("ms");
  const done = c.action("media:done");
  await c.click(done);
  assert.equal(c.count.analyse, 0);
  await c.sendMedia({ ref: "known-large", fileSize: 21 * 1024 * 1024 });
  assert.deepEqual(c.downloads, []);
  await c.sendMedia({ ref: "actual-large" });
  assert.deepEqual(c.uploads, []);
  await Promise.all([
    c.sendMedia({ ref: "sample-photo", mediaId: "1", caption: "Sample: wet rice" }),
    c.sendMedia({ ref: "sample-photo", mediaId: "1", caption: "Sample: wet rice" }),
    c.sendMedia({ ref: "sample-video", mediaId: "2", kind: "video" }),
    c.sendMedia({ ref: "sample-voice", mediaId: "3", kind: "voice" }),
    ...Array.from({ length: 8 }, (_, i) => c.sendMedia({ ref: `sample-${i}`, mediaId: `id-${i}` })),
  ]);
  assert.deepEqual(c.uploads.slice(0, 3), ["sample-photo", "sample-video", "sample-voice"]);
  assert.equal(c.uploads.length, 10);
  assert.equal(c.downloads.length, 11);
  assert.equal(c.report?.description, "Sample: wet rice");
  c.fail.analyse = true;
  await c.click(done);
  assert.equal(c.session.state, "media");
  c.fail.analyse = false;
  await c.choose("media:done");
  assert.equal(c.session.state, "review");
  assert.match(c.messages.at(-1)?.text ?? "", /simulasi[\s\S]*Frame 1/i);
  const oldConfirm = c.action("review:confirm");
  await c.text("1 30");
  assert.equal(c.report?.items[0].confirmedUnitRm, 30);
  await c.click(oldConfirm);
  assert.equal(c.session.state, "review");
  assert.equal(c.report?.status, "analysed");
  await c.choose("review:confirm");
  assert.equal(c.report?.status, "confirmed");
  await c.choose("reg:no");
  assert.equal(c.count.register, 0);
  assert.equal(c.count.deliver, 1);
  assert.equal(c.report?.consentAt, undefined);
  assert.equal(c.session.state, "done");
});

test("Chinese restart recovers unfinished analysis and retries the PDF without re-registering", async () => {
  const c = fakeFlow();
  await c.reachMedia("zh");
  await c.sendMedia({ kind: "voice" });
  c.restart("analysing");
  await c.text("/resume");
  assert.equal(c.session.state, "review");
  assert.match(c.messages.at(-1)?.text ?? "", /模拟分析/);
  await c.choose("review:confirm");
  const accept = c.action("reg:yes");
  c.fail.pdf = true;
  await c.click(accept);
  assert.equal(c.count.register, 1);
  assert.ok(c.report?.consentAt);
  assert.equal(c.count.deliver, 0);
  c.fail.pdf = false;
  c.restart();
  await c.text("/resume");
  assert.equal(c.count.register, 1);
  assert.equal(c.count.deliver, 1);
  await c.click(accept);
  assert.equal(c.count.deliver, 1);
  assert.equal(c.session.state, "done");
  await c.text("/new");
  await c.click(accept);
  assert.equal(c.count.create, 1);
  assert.equal(c.session.state, "start");
});

test("a file saved before a lost response is acknowledged without asking for a resend", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  const done = c.action("media:done");
  const photo = { mediaId: "1", caption: "Sample: wet rice" };
  c.fail.uploadResponse = true;
  await c.sendMedia(photo);
  assert.equal(c.report?.description, photo.caption);
  assert.ok(!c.messages.some(({ text }) => text.includes("send it again")));
  c.fail.uploadResponse = false;
  await c.sendMedia(photo);
  assert.equal(c.uploads.length, 1);
  assert.equal(c.report?.description, photo.caption);
  await c.click(done);
});

test("an original committed before a frame failure stays pending and blocks analysis after restart", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  const done = c.action("media:done");
  c.fail.frame = true;
  await c.sendMedia({ mediaId: "Sample: partial-photo" });
  assert.ok(c.session.data.pendingMedia);
  assert.deepEqual(c.session.data.mediaIds ?? [], []);
  assert.match(c.messages.at(-1)?.text ?? "", /frames[\s\S]*\/resume[\s\S]*\/new/);
  c.restart();
  await c.click(done);
  await c.sendMedia({ ref: "Sample: another-photo" });
  assert.equal(c.count.analyse, 0);
  assert.equal(c.uploads.length, 1);
  assert.ok(c.session.data.pendingMedia);
  c.restoreFrame();
  await c.text("/resume");
  assert.equal(c.session.data.pendingMedia, undefined);
  assert.deepEqual(c.session.data.mediaIds, ["Sample: partial-photo"]);
  await c.choose("media:done");
  assert.equal(c.count.analyse, 1);
});

test("a frame row cannot complete photo recovery until its bytes exist and match its hash", async () => {
  for (const failure of ["frameMissing", "frameTampered"] as const) {
    const c = fakeFlow();
    await c.reachMedia("en");
    const done = c.action("media:done");
    c.fail.uploadResponse = true;
    c.fail[failure] = true;
    await c.sendMedia({ mediaId: "Sample: interrupted-frame-upload" });
    assert.ok(c.session.data.pendingMedia);
    assert.deepEqual(c.session.data.mediaIds ?? [], []);
    assert.match(c.messages.at(-1)?.text ?? "", /frames[\s\S]*\/resume/);
    c.restart();
    await c.click(done);
    assert.equal(c.count.analyse, 0);
    assert.ok(c.session.data.pendingMedia);
    c.fail[failure] = false;
    await c.text("/resume");
    assert.equal(c.session.data.pendingMedia, undefined);
    assert.deepEqual(c.session.data.mediaIds, ["Sample: interrupted-frame-upload"]);
    await c.choose("media:done");
    assert.equal(c.count.analyse, 1);
  }
});

test("a failed video upload cannot be declared complete from a partially saved frame set", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  c.fail.uploadResponse = true;
  await c.sendMedia({ mediaId: "Sample: partial-video", kind: "video" });
  c.restart();
  await c.text("/resume");
  await c.choose("media:done");
  assert.ok(c.session.data.pendingMedia);
  assert.equal(c.count.analyse, 0);
  assert.deepEqual(c.session.data.mediaIds ?? [], []);
});

test("a resend with a new message ID during upload recovery only counts once", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  const done = c.action("media:done");
  const photo = { caption: "Sample: wet rice" };
  c.fail.uploadResponse = true;
  c.fail.uploadLookup = true;
  await c.sendMedia({ ...photo, mediaId: "1" });
  assert.match(c.messages.at(-1)?.text ?? "", /\/resume/);
  c.fail.uploadResponse = false;
  c.fail.uploadLookup = false;
  await c.sendMedia({ ...photo, mediaId: "2" });
  await c.sendMedia({ ...photo, mediaId: "2" });
  assert.equal(c.uploads.length, 1);
  assert.equal(c.report?.description, photo.caption);
  await c.sendMedia({ ...photo, mediaId: "3" });
  assert.equal(c.uploads.length, 2);
  await c.click(done);
});

test("a different album file received during an outage is named as unprocessed and can be resent", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  const done = c.action("media:done");
  const first = { ref: "sample-first-photo", caption: "Sample: wet rice", mediaId: "1" };
  const second = { ref: "sample-second-photo", caption: "Sample: wet counter", mediaId: "2" };
  c.fail.uploadResponse = true;
  c.fail.uploadLookup = true;
  await c.sendMedia(first);
  await c.sendMedia(first);
  assert.match(c.messages.at(-1)?.text ?? "", /upload status is still unknown/);
  await c.sendMedia(second);
  assert.match(c.messages.at(-1)?.text ?? "", /new file was not processed/);
  assert.match(c.messages.at(-1)?.text ?? "", /\/resume[\s\S]*resend this file/);
  assert.deepEqual(c.downloads, [first.ref]);
  c.fail.uploadResponse = false;
  c.fail.uploadLookup = false;
  await c.text("/resume");
  await c.sendMedia({ ...second, mediaId: "3" });
  assert.deepEqual(c.uploads, [first.ref, second.ref]);
  assert.equal(c.report?.description, first.caption + "\n" + second.caption);
  await c.click(done);
});

test("retrying a failed link send keeps the already delivered PDF and registration", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  const done = c.action("media:done");
  await c.sendMedia();
  await c.click(done);
  await c.choose("review:confirm");
  c.fail.send = true;
  await c.choose("reg:yes");
  c.fail.send = false;
  assert.equal(c.session.state, "deliver_link");
  await c.text("/resume");
  assert.equal(c.count.deliver, 1);
  assert.equal(c.count.register, 1);
  assert.equal(c.session.state, "done");
});

test("pending album acknowledgements are cancelled on reset and handled when sending fails", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  await c.sendMedia();
  await c.text("/reset");
  await new Promise((resolve) => setTimeout(resolve, 2050));
  assert.equal(c.messages.some(({ text }) => text.startsWith("Received")), false);

  await c.reachMedia("en");
  const done = c.action("media:done");
  const failure = Promise.withResolvers<void>();
  c.hooks.onAlbum = () => failure.promise;
  await c.sendMedia();
  await new Promise((resolve) => setTimeout(resolve, 2050));
  assert.ok(c.messages.some(({ text }) => text.startsWith("Received")));
  const queued = c.click(done);
  failure.reject(new Error("sample acknowledgement failed"));
  await queued;
  assert.equal(c.session.state, "review");
  await c.text("/reset");
});

test("current location shared at the photo step stamps the next photos as taken on site", async () => {
  const c = fakeFlow();
  await c.reachMedia("en");
  assert.deepEqual(c.locationRequests, ["📍 Share current location"]);
  assert.match(c.messages.at(-1)?.text ?? "", /Send them as a FILE|as a FILE/);
  await c.sendMedia({ ref: "before-fix", mediaId: "a" });
  assert.equal(c.lives[0], undefined); // no location shared yet → graded from the file's own data
  await c.receive({ chatId, type: "location", lat: 3.3412, lng: 101.2501 });
  assert.equal(c.session.state, "media");
  assert.match(c.messages.at(-1)?.text ?? "", /taken on site/);
  await c.sendMedia({ ref: "after-fix", mediaId: "b" });
  await c.sendMedia({ ref: "voice-after-fix", mediaId: "c", kind: "voice" });
  assert.deepEqual(c.lives[1], { lat: 3.3412, lng: 101.2501, source: "site" });
  assert.equal(c.lives[2], undefined); // voice notes are never stamped
  // a stale fix (older than 15 min) no longer stamps photos
  c.session.data.siteFix!.at -= 16 * 60 * 1000;
  await c.sendMedia({ ref: "late", mediaId: "d" });
  assert.equal(c.lives[3], undefined);
});
