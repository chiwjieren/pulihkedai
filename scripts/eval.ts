// S6 — accuracy on eval/<case>/ folders. Run: pnpm eval
// Each case folder: images (*.jpg/png), optional video (*.mp4), optional voice (*.ogg/mp3), description.txt (optional),
// expected.json: { "lang": "ms", "businessType": "runcit", "items": ["rice", "fridge", ...] }  (keywords, any language)
// Prints "caught X of Y visible items" per case and overall. Quote the measured number in the pitch.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { analyseWithGemini } from "../src/core/analyzer/gemini";
import { MAX_FRAMES, toFrameJpeg, toMp3, videoFrames } from "../src/core/media";
import { EMPTY_PROFILE, type BusinessType, type Lang } from "../src/core/types";

const ROOT = path.join(process.cwd(), "eval");

async function main() {
  if (!existsSync(ROOT)) return console.log("No eval/ folder yet — add cases (see header comment).");
  const cases = readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_")); // _example etc. are templates
  let caught = 0;
  let total = 0;
  for (const c of cases) {
    const dir = path.join(ROOT, c.name);
    if (!existsSync(path.join(dir, "expected.json"))) continue;
    const expected = JSON.parse(readFileSync(path.join(dir, "expected.json"), "utf8")) as {
      lang: Lang;
      businessType: BusinessType;
      items: string[];
    };
    const files = readdirSync(dir);
    // Same pipeline as uploads: images → 768 px JPEG, videos → 1 fps frames, max 8, numbered 1..N.
    const jpegs: Buffer[] = [];
    for (const f of [...files].sort()) {
      const room = MAX_FRAMES - jpegs.length;
      if (room <= 0) break;
      const buf = readFileSync(path.join(dir, f));
      if (/\.(jpe?g|png|webp)$/i.test(f)) jpegs.push(await toFrameJpeg(buf, path.extname(f)));
      else if (/\.(mp4|mov|webm|3gp)$/i.test(f)) jpegs.push(...(await videoFrames(buf, path.extname(f), room)));
    }
    const frames = jpegs.map((buffer, i) => ({ frameIndex: i + 1, buffer }));
    const voiceFile = files.find((f) => /\.(ogg|oga|opus|mp3|m4a|wav)$/i.test(f));
    const desc = existsSync(path.join(dir, "description.txt")) ? readFileSync(path.join(dir, "description.txt"), "utf8") : "";

    const out = await analyseWithGemini({
      lang: expected.lang,
      profile: { ...EMPTY_PROFILE, businessType: expected.businessType },
      description: desc,
      frames,
      voice: voiceFile
        ? { buffer: await toMp3(readFileSync(path.join(dir, voiceFile)), path.extname(voiceFile)), mime: "audio/mpeg" }
        : undefined,
    });
    const names = out.items.map((i) => i.name.toLowerCase()).join(" | ");
    const hits = expected.items.filter((k) => names.includes(k.toLowerCase()));
    caught += hits.length;
    total += expected.items.length;
    if (!frames.length && !voiceFile && !desc) console.log(`${c.name}: ⚠️ no media found`);
    console.log(`${c.name}: caught ${hits.length} of ${expected.items.length} — ${names}`);
  }
  console.log(`\nOverall: caught ${caught} of ${total} visible items (${total ? Math.round((100 * caught) / total) : 0}%)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
