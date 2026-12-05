// Telegram adapter (grammY). Bot API downloads are limited to 20 MB → ask for short videos.
import { Bot, InlineKeyboard, InputFile } from "grammy";
import type { ChannelAdapter } from "../flow";

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp4: "video/mp4", mov: "video/quicktime", oga: "audio/ogg", ogg: "audio/ogg", mp3: "audio/mpeg", m4a: "audio/mp4",
};

export function telegramAdapter(bot: Bot): ChannelAdapter {
  const token = bot.token;
  return {
    channel: "telegram",
    async sendText(chatId, text) {
      await bot.api.sendMessage(chatId, text);
    },
    async sendButtons(chatId, text, buttons) {
      const kb = new InlineKeyboard();
      const perRow = buttons.length > 3 || buttons.some((b) => b.label.length > 14) ? 1 : buttons.length;
      buttons.forEach((b, i) => {
        kb.text(b.label, b.id);
        if ((i + 1) % perRow === 0) kb.row();
      });
      await bot.api.sendMessage(chatId, text, { reply_markup: kb });
    },
    async sendFile(chatId, file, filename, caption) {
      await bot.api.sendDocument(chatId, new InputFile(file, filename), caption ? { caption } : undefined);
    },
    async downloadMedia(fileId) {
      const f = await bot.api.getFile(fileId);
      if (!f.file_path) throw new Error("Telegram returned no file_path (file > 20 MB?)");
      const res = await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`);
      if (!res.ok) throw new Error(`Telegram download failed: ${res.status}`);
      const ext = f.file_path.split(".").pop()?.toLowerCase() ?? "";
      return {
        buffer: Buffer.from(await res.arrayBuffer()),
        mime: MIME_BY_EXT[ext] ?? "application/octet-stream",
        filename: f.file_path.split("/").pop() ?? `file.${ext}`,
      };
    },
  };
}
