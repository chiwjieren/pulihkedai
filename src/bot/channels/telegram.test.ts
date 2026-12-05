import assert from "node:assert/strict";
import { test } from "node:test";
import { Bot } from "grammy";
import type { Update } from "grammy/types";
import type { Incoming } from "../flow";
import { connectTelegram, telegramAdapter } from "./telegram";

const MAX_SIZE = 20 * 1024 * 1024;
const telegramToken = "123456:sample_test_bot_token";
const trader = { id: 900, first_name: "Sample: Trader", is_bot: false };
const privateChat = { id: trader.id, type: "private", first_name: trader.first_name } as const;
const message = { message_id: 42, date: 1_798_000_000, from: trader, chat: privateChat };
const telegramFile = { file_id: "file-id", file_unique_id: "unique-id", file_path: "documents/file_0.bin" };
const botInfo = {
  id: 123456,
  is_bot: true,
  first_name: "Sample: PulihKedai",
  username: "sample_pulihkedai_bot",
  can_join_groups: true,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  supports_guest_queries: false,
  needs_inline_query_location: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  has_topics_enabled: false,
  has_topic_sidebar: false,
  allows_users_to_create_topics: false,
  can_manage_bots: false,
  supports_join_request_queries: false,
} as const;

function fixtureBot(responses: Record<string, unknown> = {}) {
  const calls: { method: string; body: unknown }[] = [];
  const fetchApi: typeof fetch = async (request, options) => {
    const method = new URL(String(request)).pathname.split("/").at(-1) ?? "";
    const raw = options?.body;
    const body: unknown = typeof raw === "string" ? JSON.parse(raw) : undefined;
    calls.push({ method, body });
    assert.ok(method in responses || method === "sendMessage" || method === "answerCallbackQuery", method);
    return Response.json({ ok: true, result: responses[method] ?? (method === "sendMessage" ? message : true) });
  };
  return { bot: new Bot(telegramToken, { botInfo, client: { fetch: fetchApi } }), calls };
}

test("long replies preserve Unicode and place the inline keyboard on the final chunk", async () => {
  const { bot, calls } = fixtureBot();
  const adapter = telegramAdapter(bot);
  const first = "中".repeat(4095);
  const final = "😀" + "🍚".repeat(10);

  await adapter.sendButtons(String(trader.id), first + final, [{ id: "review:confirm", label: "确认" }]);

  assert.equal(calls.length, 2);
  assert.deepEqual(calls, [
    { method: "sendMessage", body: { chat_id: "900", text: first } },
    { method: "sendMessage", body: { chat_id: "900", text: final, reply_markup: { inline_keyboard: [[{ text: "确认", callback_data: "review:confirm" }]] } } },
  ]);
});

test("announced oversize is rejected before getFile", async () => {
  const { bot, calls } = fixtureBot();
  const adapter = telegramAdapter(bot);

  await assert.rejects(adapter.downloadMedia("file-id", { fileSize: MAX_SIZE + 1 }), { reason: "too_large" });
  assert.deepEqual(calls, []);
});

test("getFile oversize is rejected before downloading", async (context) => {
  const { bot, calls } = fixtureBot({ getFile: { ...telegramFile, file_size: MAX_SIZE + 1 } });
  const adapter = telegramAdapter(bot);
  const fetchBody = context.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected file fetch"); });

  await assert.rejects(adapter.downloadMedia("file-id"), { reason: "too_large" });
  assert.deepEqual(calls, [{ method: "getFile", body: { file_id: "file-id" } }]);
  assert.equal(fetchBody.mock.callCount(), 0);
});

test("an excessive HTTP Content-Length is rejected before reading the body", async (context) => {
  const { bot } = fixtureBot({ getFile: telegramFile });
  const body = new Response("sample", { headers: { "Content-Length": String(MAX_SIZE + 1) } });
  context.mock.method(globalThis, "fetch", async () => body);

  await assert.rejects(telegramAdapter(bot).downloadMedia("file-id"), { reason: "too_large" });
});

test("a file larger than the limit is rejected even without metadata", async (context) => {
  const { bot } = fixtureBot({ getFile: telegramFile });
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_SIZE));
      controller.enqueue(Uint8Array.of(1));
      controller.close();
    },
  });
  context.mock.method(globalThis, "fetch", async () => new Response(stream));

  await assert.rejects(telegramAdapter(bot).downloadMedia("file-id"), { reason: "too_large" });
});

test("file fetch receives a deadline and download errors omit the token and URL", async (context) => {
  const { bot } = fixtureBot({ getFile: telegramFile });
  const fetchBody = context.mock.method(globalThis, "fetch", async (url: string) => {
    throw new Error(`Connection failed for ${url}`);
  });

  await assert.rejects(telegramAdapter(bot).downloadMedia("file-id"), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, "Media download unavailable");
    assert.equal(error.cause, undefined);
    return true;
  });
  assert.equal(fetchBody.mock.callCount(), 1);
  const options = fetchBody.mock.calls[0].arguments[1];
  assert.ok(options?.signal instanceof AbortSignal);
  assert.equal(options.redirect, "error");
});

test("document downloads preserve the original filename and media type", async (context) => {
  const { bot } = fixtureBot({ getFile: telegramFile });
  context.mock.method(globalThis, "fetch", async () => new Response(Uint8Array.of(1, 2, 3)));

  const download = await telegramAdapter(bot).downloadMedia("file-id", {
    filename: "sample-banjir.heic",
    mime: "image/heic",
    fileSize: 3,
  });

  assert.deepEqual(download, { buffer: Buffer.from([1, 2, 3]), filename: "sample-banjir.heic", mime: "image/heic" });
});

test("document updates carry the caption and original metadata into the trader flow", async () => {
  const { bot } = fixtureBot();
  const incoming: Incoming[] = [];
  const drain = connectTelegram(bot, async (_adapter, update) => { incoming.push(update); });

  await bot.handleUpdate({
    update_id: 1,
    message: {
      ...message,
      caption: "Sample: air naik paras lutut",
      document: { file_id: "file-id", file_unique_id: "unique-id", file_size: 30, file_name: "sample.heic", mime_type: "image/heic" },
    },
  });
  await drain();

  assert.deepEqual(incoming, [{
    type: "media", chatId: "900", kind: "photo", ref: "file-id", mediaId: "42", caption: "Sample: air naik paras lutut",
    fileSize: 30, filename: "sample.heic", mime: "image/heic",
  }]);
});

test("group commands and callbacks direct traders to private chat without opening a session", async () => {
  const { bot, calls } = fixtureBot();
  const incoming: Incoming[] = [];
  const drain = connectTelegram(bot, async (_adapter, update) => { incoming.push(update); });
  const groupChat = { type: "supergroup", id: -1234, title: "Sample: Group" } as const;
  const groupMessage = { ...message, from: trader, chat: groupChat, text: "/start@sample_pulihkedai_bot" };

  await bot.handleUpdate({ update_id: 1, message: groupMessage });
  await bot.handleUpdate({
    update_id: 2,
    callback_query: { id: "callback-1", from: trader, chat_instance: "group-id", message: groupMessage, data: "consent:yes" },
  });
  await drain();

  assert.deepEqual(incoming, []);
  assert.deepEqual(calls.map((call) => call.method), ["sendMessage", "answerCallbackQuery"]);
  assert.match(JSON.stringify(calls), /private chat/);
});

const traderUpdates = [
  { update_id: 1, message: { ...message, photo: [{ file_id: "photo-id", file_unique_id: "unique-photo", width: 400, height: 320 }] } },
  { update_id: 2, callback_query: { id: "callback-2", from: trader, chat_instance: "private-id", message, data: "media:done" } },
] satisfies Update[];

for (const [name, update] of [["photo upload", traderUpdates[0]], ["Done callback", traderUpdates[1]]] as const) {
  test(`polling and shutdown wait for the ${name} to complete`, async () => {
    const { bot } = fixtureBot();
    const started = Promise.withResolvers<void>();
    const inProgress = Promise.withResolvers<void>();
    const drain = connectTelegram(bot, () => {
      started.resolve();
      return inProgress.promise;
    });
    const handling = bot.handleUpdate(update);
    await started.promise;
    const draining = drain();

    try {
      const nextTurn = new Promise<string>((resolve) => setImmediate(() => resolve("waiting")));
      assert.equal(await Promise.race([handling.then(() => "handled"), draining.then(() => "drained"), nextTurn]), "waiting");
    } finally {
      inProgress.resolve();
      await Promise.all([handling, draining]);
    }
  });
}
