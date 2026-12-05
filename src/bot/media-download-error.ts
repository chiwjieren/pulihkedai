export class MediaDownloadError extends Error {
  constructor(readonly reason: "too_large" | "unavailable") {
    super(reason === "too_large" ? "Media exceeds the download limit" : "Media download unavailable");
    this.name = "MediaDownloadError";
  }
}
