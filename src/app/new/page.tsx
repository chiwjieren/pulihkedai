import type { Metadata } from "next";
import { Wizard } from "./wizard";

export const metadata: Metadata = { title: "Laporan baru — PulihKedai" };

// B1-2: web trader wizard. Mirrors the bot flow (BUILD-SPEC §11/§12). No params read here, so no <Suspense> needed.
export default function NewReportPage() {
  return <Wizard />;
}
