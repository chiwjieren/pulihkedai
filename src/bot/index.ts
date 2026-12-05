// Telegram long polling entry point. Run with pnpm bot.
import { Bot } from "grammy";
import { connectTelegram, logTelegramError } from "./channels/telegram";
import { handleIncoming } from "./flow";

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN missing in .env.local");
    process.exitCode = 1;
    return;
  }
  if (!/^\d+:[a-zA-Z0-9_-]+$/.test(token)) {
    console.error("TELEGRAM_BOT_TOKEN in .env.local has an invalid format");
    process.exitCode = 1;
    return;
  }
  const missingSupabase = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter((name) => !process.env[name]?.trim());
  if (missingSupabase.length) {
    console.error(`Missing in .env.local: ${missingSupabase.join(", ")}`);
    process.exitCode = 1;
    return;
  }

  const bot = new Bot(token, { client: { sensitiveLogs: false, timeoutSeconds: 45 } });
  const drain = connectTelegram(bot, handleIncoming);
  let stopping: Promise<void> | undefined;

  function stop() {
    // grammY confirms its current update when stopping, so finish that work first.
    stopping ??= drain().then(() => bot.stop()).catch((error: unknown) => logTelegramError("shutdown", error));
  }

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  try {
    const webhook = await bot.api.getWebhookInfo();
    if (stopping) return;
    if (webhook.url) {
      console.error("Telegram webhook is active. Remove it before starting long polling.");
      process.exitCode = 1;
      return;
    }

    await bot.api.setMyCommands([
      { command: "start", description: "Mula / Start / 开始" },
      { command: "new", description: "Laporan baru / New report / 新报告" },
      { command: "reset", description: "Set semula / Reset / 重置" },
    ]);
    if (stopping) return;

    await bot.start({
      allowed_updates: ["message", "callback_query"],
      limit: 1,
      onStart: () => console.info("PulihKedai bot running (long polling)…"),
    });
  } catch (error) {
    if (!stopping) throw error;
  } finally {
    await stopping;
    await drain();
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}

void main().catch((error: unknown) => {
  logTelegramError("startup or polling", error);
  process.exitCode = 1;
});
