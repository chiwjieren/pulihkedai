// Capture provenance: grade each original photo/video by the capture time and GPS location embedded
// in the file (EXIF for photos, container metadata for videos). Pure, no I/O.
//
// Traders usually report days after the flood, so gallery photos are allowed. Trust comes from the
// metadata, and the officer decides. Missing metadata is graded, never rejected:
//   verified   — capture time AND GPS present, time not before the flood, GPS near the trader's shop
//   partial    — only one of time / GPS present, and nothing contradicts the claim
//   unverified — no time and no GPS (screenshot, download, compressed copy), or time/place contradicts the claim
import type { Evidence, Profile, Trust, TrustReason } from "./types";

const DAY = 24 * 60 * 60 * 1000;
/** A photo this far (km) from the location the trader shared counts as "far from shop". */
export const MAX_DISTANCE_KM = 25;

export interface CaptureGrade {
  trust: Trust;
  reasons: TrustReason[];
  distanceKm?: number;
}

/** Great-circle distance in km (haversine). */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Only original photos and videos are graded; voice notes and frames are not. */
export function isGraded(e: Pick<Evidence, "kind">): boolean {
  return e.kind === "photo" || e.kind === "video";
}

export function gradeCapture(
  e: Pick<Evidence, "kind" | "capturedAt" | "receivedAt" | "gpsLat" | "gpsLng">,
  profile: Pick<Profile, "floodDate" | "lat" | "lng">,
): CaptureGrade | null {
  if (!isGraded(e)) return null;
  const reasons: TrustReason[] = [];
  let contradicted = false;

  const captured = e.capturedAt ? Date.parse(e.capturedAt) : NaN;
  const hasTime = !isNaN(captured);
  if (!hasTime) reasons.push("no_time");
  else {
    const flood = Date.parse(profile.floodDate);
    if (!isNaN(flood) && captured < flood - DAY) {
      reasons.push("before_flood");
      contradicted = true;
    }
    const received = Date.parse(e.receivedAt);
    if (!isNaN(received) && captured > received + DAY) {
      reasons.push("future_time");
      contradicted = true;
    }
  }

  const hasGps = typeof e.gpsLat === "number" && typeof e.gpsLng === "number";
  let km: number | undefined;
  if (!hasGps) reasons.push("no_gps");
  else if (typeof profile.lat === "number" && typeof profile.lng === "number") {
    km = Math.round(distanceKm(e.gpsLat!, e.gpsLng!, profile.lat, profile.lng) * 10) / 10;
    if (km > MAX_DISTANCE_KM) {
      reasons.push("far_from_shop");
      contradicted = true;
    }
  }

  const trust: Trust = contradicted || (!hasTime && !hasGps) ? "unverified" : hasTime && hasGps ? "verified" : "partial";
  return { trust, reasons, distanceKm: km };
}

/** Attach `trust` / `trustReasons` / `distanceKm` to originals (read-time only, never stored). */
export function withProvenance<E extends Evidence>(evidence: E[], profile: Profile): E[] {
  return evidence.map((e) => {
    const g = gradeCapture(e, profile);
    return g ? { ...e, trust: g.trust, trustReasons: g.reasons, distanceKm: g.distanceKm } : e;
  });
}

/** "5 of 7 verified" summary over graded originals. */
export function provenanceSummary(evidence: Evidence[], profile: Profile) {
  const grades = evidence.map((e) => gradeCapture(e, profile)).filter((g): g is CaptureGrade => !!g);
  return {
    total: grades.length,
    verified: grades.filter((g) => g.trust === "verified").length,
    partial: grades.filter((g) => g.trust === "partial").length,
    unverified: grades.filter((g) => g.trust === "unverified").length,
  };
}
