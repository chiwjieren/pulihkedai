"use client";

// S2: officer map. react-leaflet + OpenStreetMap tiles. Client-only — loaded with next/dynamic({ ssr: false }).
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import Link from "next/link";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import { latLngBounds } from "leaflet";
import { rm } from "@/lib/loss";
import { tr } from "@/lib/web-i18n";
import type { Lang, Report } from "@/core/types";

export type MapRow = { r: Report; total: number };

const MALAYSIA: [number, number] = [4.2, 108]; // fallback centre when nothing is plotted

function FitBounds({ points, signature }: { points: [number, number][]; signature: string }) {
  const map = useMap();
  useEffect(() => {
    // Refit only when the set of plotted reports changes — not on every 5 s poll, so panning isn't undone.
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 11);
    else map.fitBounds(latLngBounds(points), { padding: [32, 32], maxZoom: 12 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` stands in for `points`
  }, [signature, map]);
  return null;
}

export default function OfficerMap({ rows, lang }: { rows: MapRow[]; lang: Lang }) {
  const plotted = rows.filter((x) => x.r.profile.lat != null && x.r.profile.lng != null);
  const points = plotted.map((x) => [x.r.profile.lat!, x.r.profile.lng!] as [number, number]);
  const max = Math.max(1, ...plotted.map((x) => x.total));

  return (
    <MapContainer center={MALAYSIA} zoom={6} scrollWheelZoom={false} className="z-0 h-72 w-full rounded-2xl sm:h-96" aria-label={tr(lang, "off.map")}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitBounds points={points} signature={plotted.map((x) => x.r.id).join(",")} />
      {plotted.map(({ r, total }) => {
        const flagged = r.flags.length > 0;
        return (
          <CircleMarker
            key={r.id}
            center={[r.profile.lat!, r.profile.lng!]}
            radius={7 + 11 * Math.sqrt(total / max)} // area ~ loss
            pathOptions={{
              color: flagged ? "#b91c1c" : "#1f5f3f",
              fillColor: flagged ? "#ef4444" : "#2f8f5f",
              fillOpacity: 0.55,
              weight: flagged ? 3 : 2,
            }}
          >
            <Popup>
              <div className="space-y-1 text-sm [&_p]:m-0">
                <Link href={`/report/${r.id}`} className="font-mono font-medium text-primary underline">
                  {r.id}
                </Link>
                <p className="font-medium">{r.profile.traderName}</p>
                <p>
                  {r.profile.district}, {r.profile.state}
                </p>
                <p className="font-semibold">{rm(total)}</p>
                {flagged && <p className="text-red-700">{tr(lang, "off.mapFlags", { n: r.flags.length })}</p>}
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
