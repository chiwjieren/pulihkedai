// Shared contracts. Owned by Builder 2 — announce changes before merging (BUILD-SPEC §0.5).

export type Lang = "ms" | "en" | "zh";
export type Channel = "telegram" | "web";
export type BusinessType = "runcit" | "hawker" | "workshop" | "salon" | "other";
export type ReportStatus = "draft" | "analysed" | "confirmed" | "registered";

export const LANGS: Lang[] = ["ms", "en", "zh"];
export const BUSINESS_TYPES: BusinessType[] = ["runcit", "hawker", "workshop", "salon", "other"];

export interface Profile {
  traderName: string;
  phone?: string;
  businessName?: string;
  businessType: BusinessType;
  state: string; // "Selangor"
  district: string; // "Kuala Selangor"
  lat?: number;
  lng?: number;
  hasSsm: boolean;
  insured: boolean;
  hasLoan: boolean;
  salesDropped: boolean;
  floodDate: string; // ISO date
}

export type EvidenceKind = "photo" | "video" | "voice" | "frame";
export type UploadKind = Exclude<EvidenceKind, "frame">;

export interface Evidence {
  id: string;
  reportId: string;
  kind: EvidenceKind;
  storagePath: string; // "<reportId>/<file>" in bucket
  sha256: string;
  sizeKb: number;
  mime: string;
  capturedAt?: string; // EXIF (photos) or container creation_time (videos)
  gpsLat?: number; // EXIF GPS (photos) or container location (videos)
  gpsLng?: number;
  /** Where capturedAt/gps came from: the file itself, or stamped by us when it was taken/sent live. */
  captureSource?: CaptureSource;
  receivedAt: string;
  frameIndex?: number; // kind=frame: 1-based "Frame N"
  parentId?: string; // frame → source video/photo
  url?: string; // signed URL, added at read time only (never stored)
  trust?: Trust; // capture provenance grade, added at read time only (see provenance.ts)
  trustReasons?: TrustReason[];
  distanceKm?: number; // from the location the trader shared, when both are known
}

export type Trust = "verified" | "partial" | "unverified";
/** exif = read from the file; site = Telegram photo sent right after sharing current location;
 *  camera = web "Take photo now" (phone camera + browser GPS). site/camera use our server's clock. */
export type CaptureSource = "exif" | "site" | "camera";
/** A live location fix supplied alongside an upload. */
export interface LiveFix {
  lat: number;
  lng: number;
  source: "site" | "camera";
}
export type TrustReason = "no_time" | "no_gps" | "before_flood" | "future_time" | "far_from_shop";

export type ItemCategory = "stock" | "equipment" | "fixtures" | "premises" | "vehicle";
export type ItemCondition = "destroyed" | "damaged" | "salvageable";

export interface LossItem {
  id: string;
  name: string;
  category: ItemCategory;
  qty: number;
  unit: string;
  condition: ItemCondition;
  estUnitRm: number;
  confirmedUnitRm: number | null;
  confidence: "low" | "medium" | "high";
  source: "seen" | "mentioned" | "both";
  evidenceFrames: number[];
  note?: string;
}

export type Eligibility = "likely" | "maybe" | "not_eligible";

export interface AidMatch {
  schemeId: string;
  eligibility: Eligibility;
  reason: string;
  reasonKey?: string; // i18n key of `reason`, so the web UI can re-localise when the language is toggled
  missingDocs: string[];
  missingDocKeys?: string[]; // i18n keys parallel to `missingDocs`
  estAmountRm: number | null;
  statusFlag: string; // verbatim from schemes.ts
  sourceUrl: string;
}

export type FlagKind = "duplicate_media" | "date_mismatch" | "no_recorded_flood" | "low_confidence" | "unverified_capture";

export interface Flag {
  kind: FlagKind;
  detail: string;
  vars?: Record<string, string>; // template values for `detail`, so the web UI can re-localise on language toggle
}

export interface Notarization {
  method: "iota" | "timestamp";
  rootHash: string;
  ref: string;
  at: string;
  /** 2 = each leaf binds the file hash to its capture time and GPS; absent = file hashes only (legacy). */
  v?: 2;
}

export interface Report {
  id: string; // "PK-7F3A2"
  channel: Channel;
  chatId?: string;
  lang: Lang;
  status: ReportStatus;
  profile: Profile;
  description: string;
  transcript?: string;
  summary?: string;
  waterLevelCm?: number;
  analyzer?: "gemini" | "mock";
  items: LossItem[];
  aid: AidMatch[];
  flags: Flag[];
  consentAt?: string;
  registeredAt?: string;
  notarization?: Notarization;
  createdAt: string;
  updatedAt: string;
}

export interface ItemEdit {
  itemId: string;
  confirmedUnitRm?: number;
  qty?: number;
  remove?: boolean;
}

export const EMPTY_PROFILE: Profile = {
  traderName: "",
  businessType: "other",
  state: "",
  district: "",
  hasSsm: false,
  insured: false,
  hasLoan: false,
  salesDropped: false,
  floodDate: "",
};
