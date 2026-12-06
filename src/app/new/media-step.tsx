"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, FileAudio, Film, Image as ImageIcon, Loader2, MapPin, Mic, RotateCw, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/client";
import { tr } from "@/lib/web-i18n";
import type { Lang, UploadKind } from "@/core/types";

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 10;

type Fix = { lat: number; lng: number };
type Upload = { key: string; kind: UploadKind; name: string; file: Blob; live?: Fix; status: "uploading" | "done" | "failed" };
/** A photo from "Take photo now" must be this fresh to carry the live GPS (gallery files are older). */
const LIVE_MAX_AGE_MS = 5 * 60 * 1000;

/** Current GPS position, or null if denied / unavailable / slow. */
function currentFix(): Promise<Fix | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}
let uploadSeq = 0; // crypto.randomUUID needs a secure origin; the demo phone may open http://<LAN-ip>
const KIND_ICON = { photo: ImageIcon, video: Film, voice: FileAudio } as const;

function FileButton({
  label,
  accept,
  icon: Icon,
  multiple = false,
  capture,
  primary = false,
  onOpen,
  onFiles,
}: {
  label: string;
  accept: string;
  icon: typeof Camera;
  multiple?: boolean;
  capture?: "environment";
  primary?: boolean;
  onOpen?: () => void;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label className="inline-flex" onClick={onOpen}>
      <input
        type="file"
        className="peer sr-only"
        accept={accept}
        multiple={multiple}
        capture={capture}
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = ""; // allow choosing the same file again
        }}
      />
      <span
        className={
          "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-4xl border px-4 text-sm font-medium transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/30 " +
          (primary ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "border-border bg-background hover:bg-muted")
        }
      >
        <Icon className="size-4" aria-hidden /> {label}
      </span>
    </label>
  );
}

export function MediaStep({
  reportId,
  lang,
  initialDescription,
  onSubmit,
  busy,
}: {
  reportId: string;
  lang: Lang;
  initialDescription: string;
  onSubmit: (description: string) => void;
  busy: boolean;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [description, setDescription] = useState(initialDescription);
  const [recording, setRecording] = useState<number | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const fixRef = useRef<Promise<Fix | null> | null>(null); // GPS requested when the camera opens
  const countRef = useRef(0); // files accepted so far — a ref so the recorder's late onstop callback sees the live count
  const rec = useRef<{ recorder: MediaRecorder; stream: MediaStream; timer: ReturnType<typeof setInterval> } | null>(null);

  useEffect(
    () => () => {
      // stop the mic if the user leaves mid-recording
      if (rec.current) {
        clearInterval(rec.current.timer);
        rec.current.recorder.onstop = null;
        if (rec.current.recorder.state !== "inactive") rec.current.recorder.stop();
        rec.current.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );

  const patch = (key: string, status: Upload["status"]) =>
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, status } : u)));

  // One file at a time, in the order chosen, so "Frame N" numbers stay stable (BUILD-SPEC §6).
  function enqueue(u: Upload) {
    chain.current = chain.current.then(() =>
      api.uploadMedia(reportId, u.kind, u.file, u.name, u.live).then(
        () => patch(u.key, "done"),
        (e: Error) => {
          countRef.current--; // a failed file doesn't count against the limit; retry() takes the slot again
          patch(u.key, "failed");
          toast.error(`${u.name}: ${e.message}`);
        },
      ),
    );
  }

  // "Take photo now": ask for GPS as the camera opens, then send it with the fresh photo.
  function openCamera() {
    fixRef.current = currentFix();
  }

  async function addLive(files: File[]) {
    const fix = await (fixRef.current ?? currentFix());
    fixRef.current = null;
    const fresh = files.filter((f) => Date.now() - f.lastModified <= LIVE_MAX_AGE_MS);
    if (!fix) toast.message(tr(lang, "media.noFix"));
    add("photo", files, fix && fresh.length === files.length ? fix : undefined);
  }

  function add(kind: UploadKind, files: File[] | { blob: Blob; name: string }[], live?: Fix) {
    const items = files.map((f) => ("blob" in f ? f : { blob: f, name: f.name }));
    for (const it of items) {
      if (it.blob.size > MAX_BYTES) {
        toast.error(tr(lang, "media.tooBig", { name: it.name }));
        continue;
      }
      if (countRef.current >= MAX_FILES) {
        toast.error(tr(lang, "media.tooMany"));
        break;
      }
      countRef.current++;
      const u: Upload = { key: `up-${++uploadSeq}`, kind, name: it.name, file: it.blob, live, status: "uploading" };
      setUploads((l) => [...l, u]);
      enqueue(u);
    }
  }

  function retry(u: Upload) {
    if (countRef.current >= MAX_FILES) return toast.error(tr(lang, "media.tooMany"));
    countRef.current++;
    patch(u.key, "uploading");
    enqueue(u);
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = recorder.mimeType || mime || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : "webm";
        add("voice", [{ blob: new Blob(chunks, { type }), name: `voice-note.${ext}` }]);
      };
      let s = 0;
      const timer = setInterval(() => setRecording(++s), 1000);
      rec.current = { recorder, stream, timer };
      recorder.start();
      setRecording(0);
    } catch {
      toast.error(tr(lang, "media.micDenied"));
    }
  }

  function stopRecording() {
    if (!rec.current) return;
    clearInterval(rec.current.timer);
    rec.current.recorder.stop();
    rec.current = null;
    setRecording(null);
  }

  function submit() {
    if (uploads.some((u) => u.status === "uploading")) return toast.error(tr(lang, "media.wait"));
    if (!uploads.some((u) => u.status === "done")) return toast.error(tr(lang, "media.need"));
    onSubmit(description.trim());
  }

  const uploading = uploads.some((u) => u.status === "uploading");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <FileButton label={tr(lang, "media.takeNow")} accept="image/*" capture="environment" icon={Camera} primary onOpen={openCamera} onFiles={addLive} />
        <FileButton label={tr(lang, "media.photos")} accept="image/*" icon={ImageIcon} multiple onFiles={(f) => add("photo", f)} />
        <FileButton label={tr(lang, "media.video")} accept="video/*" icon={Film} onFiles={(f) => add("video", f)} />
        <FileButton label={tr(lang, "media.voice")} accept="audio/*" icon={FileAudio} onFiles={(f) => add("voice", f)} />
        {recording === null ? (
          <Button type="button" variant="outline" className="h-11" onClick={startRecording}>
            <Mic className="size-4" /> {tr(lang, "media.record")}
          </Button>
        ) : (
          <Button type="button" variant="destructive" className="h-11" onClick={stopRecording}>
            <Square className="size-4" /> {tr(lang, "media.stop")} · {tr(lang, "media.recording", { s: recording })}
          </Button>
        )}
      </div>

      {uploads.length > 0 && (
        <ul className="divide-y rounded-2xl border bg-card text-sm">
          {uploads.map((u) => {
            const Icon = KIND_ICON[u.kind];
            return (
              <li key={u.key} className="flex min-h-12 items-center gap-3 px-4 py-2">
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{u.name}</span>
                {u.live && <MapPin className="size-4 shrink-0 text-emerald-600" aria-label={tr(lang, "trust.src.camera")} />}
                {u.status === "uploading" && (
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> {tr(lang, "media.uploading")}
                  </span>
                )}
                {u.status === "done" && (
                  <span className="flex items-center gap-1.5 text-primary">
                    <CheckCircle2 className="size-4" aria-hidden /> {tr(lang, "media.uploaded")}
                  </span>
                )}
                {u.status === "failed" && (
                  <span className="flex items-center gap-1.5 text-destructive">
                    <AlertCircle className="size-4" aria-hidden /> {tr(lang, "media.failed")}
                    <Button type="button" size="icon" variant="ghost" className="size-11" onClick={() => retry(u)} aria-label={tr(lang, "wiz.retry")}>
                      <RotateCw className="size-4" />
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-2">
        <Label htmlFor="description">{tr(lang, "media.description")}</Label>
        <Textarea
          id="description"
          rows={4}
          maxLength={4000}
          placeholder={tr(lang, "media.descriptionHint")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <Button size="lg" className="h-12 w-full" onClick={submit} disabled={busy || uploading || recording !== null}>
        {(busy || uploading) && <Loader2 className="size-4 animate-spin" />}
        {tr(lang, "media.analyse")}
      </Button>
    </div>
  );
}
