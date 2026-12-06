// Typed browser-side client for the API routes (BUILD-SPEC §7). Builder 1 uses this from "use client" components.
// Types only come from src/core — never import runtime code from src/core into the browser.
import type { Evidence, ItemEdit, Lang, Profile, Report, ReportStatus, UploadKind } from "@/core/types";

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

const json = (body: unknown, method = "POST"): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  createReport: (lang: Lang) => req<Report>("/api/reports", json({ channel: "web", lang })),

  getReport: (id: string) => req<{ report: Report; evidence: Evidence[] }>(`/api/reports/${id}`),

  patchReport: (
    id: string,
    body: { profile?: Partial<Profile>; description?: string; lang?: Lang; itemEdits?: ItemEdit[]; confirmAll?: boolean; consent?: true },
  ) => req<Report>(`/api/reports/${id}`, json(body, "PATCH")),

  /** Upload one file at a time to keep frame numbering stable. */
  uploadMedia: (id: string, kind: UploadKind, file: File | Blob, filename?: string, live?: { lat: number; lng: number }) => {
    const form = new FormData();
    form.append("kind", kind);
    if (live) {
      // "Take photo now": the phone's GPS at capture; the server stamps the time.
      form.append("liveLat", String(live.lat));
      form.append("liveLng", String(live.lng));
    }
    form.append("files", file, filename ?? (file instanceof File ? file.name : `${kind}.webm`));
    return req<Evidence[]>(`/api/reports/${id}/media`, { method: "POST", body: form });
  },

  analyse: (id: string) => req<Report>(`/api/reports/${id}/analyse`, { method: "POST" }),

  register: (id: string) => req<Report>(`/api/reports/${id}/register`, json({ consent: true })),

  pdfUrl: (id: string) => `/api/reports/${id}/pdf`,

  verify: (id: string) =>
    req<{ ok: boolean; rootHash: string; recomputed: string; method: string; ref: string; at: string }>(
      `/api/reports/${id}/verify`,
    ),

  // ---- officer ----
  listReports: (passcode: string, status?: ReportStatus) =>
    req<Report[]>(`/api/reports${status ? `?status=${status}` : ""}`, { headers: { "x-officer-passcode": passcode } }),

  exportCsvUrl: (passcode: string) => `/api/officer/export?p=${encodeURIComponent(passcode)}`,
};
