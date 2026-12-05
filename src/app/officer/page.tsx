import type { Metadata } from "next";
import { OfficerDashboard } from "./officer-dashboard";

export const metadata: Metadata = { title: "Officer dashboard — PulihKedai" };

// B1-6: passcode gate → KPIs, by-district chart, table, filters, CSV export, 5 s polling.
// The passcode is checked server-side on every API call (requireOfficer); this page only holds it in sessionStorage.
export default function OfficerPage() {
  return <OfficerDashboard />;
}
