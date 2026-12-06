import { type Bot, GrammyError, HttpError, InlineKeyboard, InputFile, Keyboard } from "grammy";
import type { ChannelAdapter, Incoming } from "../flow";
import { MediaDownloadError } from "../media-download-error";

const MESSAGE_LIMIT = 4096;
const DOWNLOAD_LIMIT = 20 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 30_000;
const PRIVATE_CHAT = "Sila guna chat peribadi dengan bot.\nPlease use a private chat with the bot.\n请与机器人私聊。";

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  heic: "image/heic", heif: "image/heif", gif: "image/gif", avif: "image/avif",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska",
  oga: "audio/ogg", ogg: "audio/ogg", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav",
};

function mimeFromFilename(filename?: string): string | undefined {
  const ext = filename?.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return ext && Object.hasOwn(MIME_BY_EXT, ext) ? MIME_BY_EXT[ext] : undefined;
}

function messageChunks(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + MESSAGE_LIMIT, text.length);
    if (end < text.length) {
      const newline = text.lastIndexOf("\n", end - 1);
      if (newline >= start + MESSAGE_LIMIT / 2) {
        end = newline + 1;
      } else if (text.charCodeAt(end - 1) >= 0xd800 && text.charCodeAt(end - 1) <= 0xdbff) {
        end--;
      }
    }
    const chunk = text.slice(start, end);
    if (chunk.trim()) chunks.push(chunk);
    start = end;
  }
  return chunks;
}

function validateSize(size: number | undefined): void {
  if (size === undefined) return;
  if (size > DOWNLOAD_LIMIT) throw new MediaDownloadError("too_large");
  if (!Number.isSafeInteger(size) || size <= 0) throw new MediaDownloadError("unavailable");
}

async function readDownload(response: Response, expectedSizes: (number | undefined)[]): Promise<Buffer> {
  if (!response.ok || !response.body) throw new MediaDownloadError("unavailable");
  const contentLength = response.headers.get("content-length");
  if (contentLength !== null && !/^\d+$/.test(contentLength)) throw new MediaDownloadError("unavailable");
  const declaredLength = contentLength === null ? undefined : Number(contentLength);
  validateSize(declaredLength);

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > DOWNLOAD_LIMIT) throw new MediaDownloadError("too_large");
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }

  validateSize(bytes);
  if ([...expectedSizes, declaredLength].some((size) => size !== undefined && size !== bytes)) {
    throw new MediaDownloadError("unavailable");
  }
  return Buffer.concat(chunks, bytes);
}

export function telegramAdapter(bot: Bot): ChannelAdapter {
  async function sendMessage(chatId: string, text: string, keyboard?: InlineKeyboard) {
    const chunks = messageChunks(text);
    for (const [index, chunk] of chunks.entries()) {
      const options = keyboard && index === chunks.length - 1 ? { reply_markup: keyboard } : undefined;
      await bot.api.sendMessage(chatId, chunk, options);
    }
  }

  return {
    channel: "telegram",
    sendText: sendMessage,
    async sendButtons(chatId, text, buttons) {
      const kb = new InlineKeyboard();
      const perRow = buttons.length > 3 || buttons.some((b) => b.label.length > 14) ? 1 : buttons.length;
      buttons.forEach((b, i) => {
        kb.text(b.label, b.id);
        if ((i + 1) % perRow === 0 && i + 1 < buttons.length) kb.row();
      });
      await sendMessage(chatId, text, kb);
    },
    async requestLocation(chatId, text, label) {
      // request_location sends the phone's current GPS position in one tap.
      const kb = new Keyboard().requestLocation(label).resized().oneTime();
      await bot.api.sendMessage(chatId, text, { reply_markup: kb });
    },
    async sendFile(chatId, file, filename, caption) {
      await bot.api.sendDocument(chatId, new InputFile(file, filename), caption ? { caption } : undefined);
    },
    async downloadMedia(fileId, metadata) {
      validateSize(metadata?.fileSize);
      const controller = new AbortController();
      try {
        const file = await bot.api.getFile(fileId);
        validateSize(file.file_size);
        const segments = file.file_path?.split("/");
        if (!segments || segments.some((part) => !part || part === "." || part === ".." || part.includes("\\"))) {
          throw new MediaDownloadError("unavailable");
        }
        const filePath = segments.map(encodeURIComponent).join("/");
        const response = await fetch(`https://api.telegram.org/file/bot${bot.token}/${filePath}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)]),
          redirect: "error",
          headers: { "Accept-Encoding": "identity" },
        });
        const buffer = await readDownload(response, [metadata?.fileSize, file.file_size]);
        const fallback = segments.at(-1) ?? "file";
        const filename = metadata?.filename || fallback;
        const mime = metadata?.mime || mimeFromFilename(filename) || mimeFromFilename(fallback) || "application/octet-stream";
        return { buffer, filename, mime };
      } catch (error) {
        if (error instanceof MediaDownloadError) throw error;
        if (error instanceof GrammyError && error.error_code === 400 && /file is too big/i.test(error.description)) {
          throw new MediaDownloadError("too_large");
        }
        throw new MediaDownloadError("unavailable");
      } finally {
        controller.abort();
      }
    },
  };
}

type MediaUpdate = Extract<Incoming, { type: "media" }>;
type TelegramMedia = { file_id: string; file_size?: number; file_name?: string; mime_type?: string };

function mediaUpdate(
  chatId: string,
  message: { message_id: number; caption?: string },
  kind: MediaUpdate["kind"],
  file: TelegramMedia,
): MediaUpdate {
  return {
    type: "media", chatId, kind, ref: file.file_id, mediaId: String(message.message_id), caption: message.caption,
    fileSize: file.file_size, filename: file.file_name, mime: file.mime_type,
  };
}

export function logTelegramError(operation: string, error: unknown): void {
  if (error instanceof GrammyError) {
    console.error(`[telegram] ${operation} failed with Bot API status ${error.error_code}`);
  } else if (error instanceof HttpError) {
    console.error(`[telegram] ${operation} could not reach the Telegram Bot API`);
  } else {
    console.error(`[telegram] ${operation} failed`);
  }
}

export function connectTelegram(bot: Bot, handleIncoming: (adapter: ChannelAdapter, msg: Incoming) => Promise<void>) {
  const adapter = telegramAdapter(bot);
  const pending = new Set<Promise<unknown>>();

  function track(operation: string, work: Promise<unknown>) {
    const task = work.catch((error: unknown) => logTelegramError(operation, error));
    pending.add(task);
    return task.finally(() => { pending.delete(task); });
  }

  function dispatch(update: Incoming) {
    // grammY advances the polling offset after middleware completes. Keep the
    // update pending in Telegram while the flow saves it, even during analysis.
    return track("update", handleIncoming(adapter, update));
  }

  bot.on("message", (ctx) => {
    const msg = ctx.message;
    if (ctx.chat.type !== "private") {
      if (msg.text && /^\/(start|new|reset)(?:@\w+)?(?:\s|$)/i.test(msg.text)) {
        return track("private chat prompt", ctx.reply(PRIVATE_CHAT));
      }
      return;
    }

    const chatId = String(ctx.chat.id);
    const photo = msg.photo?.at(-1);
    const video = msg.video ?? msg.video_note;
    const voice = msg.voice ?? msg.audio;
    if (msg.text) {
      return dispatch({ type: "text", chatId, text: msg.text });
    } else if (msg.location) {
      return dispatch({ type: "location", chatId, lat: msg.location.latitude, lng: msg.location.longitude });
    } else if (photo) {
      return dispatch(mediaUpdate(chatId, msg, "photo", photo));
    } else if (video) {
      return dispatch(mediaUpdate(chatId, msg, "video", video));
    } else if (voice) {
      return dispatch(mediaUpdate(chatId, msg, "voice", voice));
    } else if (msg.document) {
      const doc = msg.document;
      const mime = doc.mime_type && doc.mime_type !== "application/octet-stream" ? doc.mime_type : mimeFromFilename(doc.file_name);
      const category = mime?.split("/")[0];
      const kind = category === "image" ? "photo" : category === "video" ? "video" : category === "audio" ? "voice" : null;
      if (kind) return dispatch(mediaUpdate(chatId, msg, kind, { ...doc, mime_type: mime }));
    }
  });
  bot.on("callback_query:data", (ctx) => {
    if (ctx.chat?.type !== "private" || ctx.chat.id !== ctx.callbackQuery.from.id) {
      return track("callback acknowledgement", ctx.answerCallbackQuery({ text: PRIVATE_CHAT, show_alert: true }));
    }
    return Promise.all([
      track("callback acknowledgement", ctx.answerCallbackQuery()),
      dispatch({ type: "button", chatId: String(ctx.chat.id), id: ctx.callbackQuery.data }),
    ]);
  });

  bot.catch((error) => logTelegramError("middleware", error.error));

  return async function drain() {
    await Promise.all(pending);
  };
}
