// Telegram bot entry — long polling (no public URL needed). Run: pnpm bot
import { Bot } from "grammy";
import { telegramAdapter } from "./channels/telegram";
import { handleIncoming } from "./flow";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN missing in .env.local");
  process.exit(1);
}

const bot = new Bot(token);
const adapter = telegramAdapter(bot);
const id = (n: number) => String(n);

// Don't await handleIncoming: grammY processes updates sequentially, and analysis takes ~30 s.
// flow.ts serialises per chat, so order is still preserved.
bot.on("message:text", (ctx) => {
  void handleIncoming(adapter, { type: "text", chatId: id(ctx.chat.id), text: ctx.message.text });
});
bot.on("callback_query:data", async (ctx) => {
  await ctx.answerCallbackQuery().catch(() => {});
  if (ctx.chat) void handleIncoming(adapter, { type: "button", chatId: id(ctx.chat.id), id: ctx.callbackQuery.data });
});
bot.on("message:location", (ctx) => {
  const { latitude, longitude } = ctx.message.location;
  void handleIncoming(adapter, { type: "location", chatId: id(ctx.chat.id), lat: latitude, lng: longitude });
});
bot.on("message:photo", (ctx) => {
  const largest = ctx.message.photo.at(-1)!;
  void handleIncoming(adapter, { type: "media", chatId: id(ctx.chat.id), kind: "photo", ref: largest.file_id });
});
bot.on(["message:video", "message:video_note"], (ctx) => {
  const v = ctx.message.video ?? ctx.message.video_note;
  if (v) void handleIncoming(adapter, { type: "media", chatId: id(ctx.chat.id), kind: "video", ref: v.file_id });
});
bot.on(["message:voice", "message:audio"], (ctx) => {
  const a = ctx.message.voice ?? ctx.message.audio;
  if (a) void handleIncoming(adapter, { type: "media", chatId: id(ctx.chat.id), kind: "voice", ref: a.file_id });
});
bot.on("message:document", (ctx) => {
  // Photos sent "as file" keep EXIF — useful for the date check.
  const d = ctx.message.document;
  const kind = d.mime_type?.startsWith("image/") ? "photo" : d.mime_type?.startsWith("video/") ? "video" : d.mime_type?.startsWith("audio/") ? "voice" : null;
  if (kind) void handleIncoming(adapter, { type: "media", chatId: id(ctx.chat.id), kind, ref: d.file_id });
});

bot.catch((err) => console.error("[bot] unhandled", err.error));

async function main() {
  await bot.api.setMyCommands([
    { command: "start", description: "Mula / Start / 开始" },
    { command: "new", description: "Laporan baru / New report / 新报告" },
    { command: "reset", description: "Set semula / Reset / 重置" },
  ]);
  console.log("PulihKedai bot running (long polling)…");
  await bot.start({ drop_pending_updates: true });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
