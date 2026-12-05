// Hand-checked flood events (S3). ONLY entries with a real source URL that a human has opened.
export interface FloodEvent {
  state: string;
  district: string;
  from: string; // ISO date
  to: string; // ISO date
  source: string;
}

export const FLOOD_EVENTS: FloodEvent[] = [
  {
    state: "Selangor",
    district: "Kuala Selangor",
    from: "2026-11-14",
    to: "2026-11-22",
    source:
      "https://www.businesstoday.com.my/2026/11/16/selangor-mulls-additional-aid-for-hawkers-and-traders-hit-by-floods/",
  },
  // TODO(team): verify dates/districts and add more (e.g. Sungai Buloh area, Nov 2026) with URLs
];
