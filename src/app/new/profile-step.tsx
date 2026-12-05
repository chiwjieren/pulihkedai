"use client";

import { useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/client";
import { BUSINESS_NAMES, tr } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";
import { BUSINESS_TYPES, EMPTY_PROFILE, type BusinessType, type Lang, type Profile } from "@/core/types";

const STATES = [
  "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang", "Perak", "Perlis", "Pulau Pinang",
  "Sabah", "Sarawak", "Selangor", "Terengganu", "Kuala Lumpur", "Putrajaya", "Labuan",
];

const isoDaysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const FLAGS = ["hasSsm", "insured", "hasLoan", "salesDropped"] as const;

export function ProfileStep({
  reportId,
  lang,
  initial,
  onSaved,
}: {
  reportId: string;
  lang: Lang;
  initial: Profile | null;
  onSaved: (p: Profile) => void;
}) {
  const [p, setP] = useState<Profile>(initial ?? EMPTY_PROFILE);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const missing = {
    traderName: !p.traderName.trim(),
    state: !p.state.trim(),
    district: !p.district.trim(),
    floodDate: !/^\d{4}-\d{2}-\d{2}$/.test(p.floodDate),
  };

  function locate() {
    if (!navigator.geolocation) return toast.error(tr(lang, "profile.locationFail"));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setP((x) => ({ ...x, lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setLocating(false);
        toast.success(tr(lang, "profile.locationOk"));
      },
      () => {
        setLocating(false);
        toast.error(tr(lang, "profile.locationFail"));
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (Object.values(missing).some(Boolean)) {
      setShowErrors(true);
      toast.error(tr(lang, "profile.required"));
      return;
    }
    const clean: Profile = {
      ...p,
      traderName: p.traderName.trim(),
      state: p.state.trim(),
      district: p.district.trim(),
      businessName: p.businessName?.trim() || undefined,
      phone: p.phone?.trim() || undefined,
    };
    setSaving(true);
    try {
      await api.patchReport(reportId, { profile: clean, lang });
      onSaved(clean);
    } catch {
      toast.error(tr(lang, "profile.saveFail"));
    } finally {
      setSaving(false);
    }
  }

  const invalid = (k: keyof typeof missing) => showErrors && missing[k];

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <Label htmlFor="traderName">{tr(lang, "profile.traderName")} *</Label>
        <Input
          id="traderName"
          className="h-11"
          autoComplete="name"
          value={p.traderName}
          aria-invalid={invalid("traderName")}
          onChange={(e) => set("traderName", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="businessName">{tr(lang, "profile.businessName")}</Label>
        <Input id="businessName" className="h-11" value={p.businessName ?? ""} onChange={(e) => set("businessName", e.target.value)} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone">{tr(lang, "profile.phone")}</Label>
        <Input id="phone" className="h-11" type="tel" autoComplete="tel" value={p.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{tr(lang, "profile.businessType")}</legend>
        <div className="flex flex-wrap gap-2">
          {BUSINESS_TYPES.map((b: BusinessType) => (
            <Button
              key={b}
              type="button"
              variant={p.businessType === b ? "default" : "outline"}
              className="h-11"
              aria-pressed={p.businessType === b}
              onClick={() => set("businessType", b)}
            >
              {BUSINESS_NAMES[b][lang]}
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="district">{tr(lang, "profile.district")} *</Label>
          <Input
            id="district"
            className="h-11"
            placeholder={tr(lang, "profile.districtHint")}
            value={p.district}
            aria-invalid={invalid("district")}
            onChange={(e) => set("district", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="state">{tr(lang, "profile.state")} *</Label>
          <Input
            id="state"
            className="h-11"
            list="pk-states"
            value={p.state}
            aria-invalid={invalid("state")}
            onChange={(e) => set("state", e.target.value)}
          />
          <datalist id="pk-states">
            {STATES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
      </div>

      <Button type="button" variant="outline" className="h-11" onClick={locate} disabled={locating}>
        {locating ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}
        {tr(lang, "profile.useLocation")}
        {p.lat != null && " ✓"}
      </Button>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{tr(lang, "profile.floodDate")} *</legend>
        <div className="flex flex-wrap items-center gap-2">
          {([
            ["profile.today", 0],
            ["profile.yesterday", 1],
            ["profile.daysAgo", 2],
          ] as const).map(([key, n]) => (
            <Button
              key={key}
              type="button"
              variant={p.floodDate === isoDaysAgo(n) ? "default" : "outline"}
              className="h-11"
              onClick={() => set("floodDate", isoDaysAgo(n))}
            >
              {tr(lang, key)}
            </Button>
          ))}
          <Input
            type="date"
            className={cn("h-11 w-44")}
            max={isoDaysAgo(0)}
            value={p.floodDate}
            aria-label={tr(lang, "profile.floodDate")}
            aria-invalid={invalid("floodDate")}
            onChange={(e) => set("floodDate", e.target.value)}
          />
        </div>
      </fieldset>

      <div className="divide-y rounded-2xl border bg-card">
        {FLAGS.map((k) => (
          <label key={k} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 px-4 py-2 text-sm">
            <span>{tr(lang, `profile.${k}`)}</span>
            <Switch checked={p[k]} onCheckedChange={(v) => set(k, v)} />
          </label>
        ))}
      </div>

      <Button type="submit" size="lg" className="h-12 w-full" disabled={saving}>
        {saving && <Loader2 className="size-4 animate-spin" />}
        {tr(lang, "wiz.next")}
      </Button>
    </form>
  );
}
