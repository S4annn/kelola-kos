import { addDays, mk, parts } from "./billing";
/**
 * Paket langganan Juragan Kos. Harga dan batas di sini adalah usulan awal:
 * ubah sesuai keputusan bisnismu, semua halaman membaca dari file ini.
 */
export type Tier = "gratis" | "juragan" | "plus";
export type Features = { detector: boolean; booking: boolean; staff: boolean; excel: boolean; waAuto: boolean };
export type PlanDef = { tier: Tier; name: string; monthly: number; maxRooms: number; maxStaff: number; features: Features; blurb: string };

export const PLANS: Record<Tier, PlanDef> = {
  gratis: {
    tier: "gratis", name: "Gratis", monthly: 0, maxRooms: 10, maxStaff: 0,
    features: { detector: false, booking: false, staff: false, excel: false, waAuto: false },
    blurb: "Untuk kos kecil yang dikelola sendiri.",
  },
  juragan: {
    tier: "juragan", name: "Juragan", monthly: 59000, maxRooms: 40, maxStaff: 2,
    features: { detector: true, booking: true, staff: true, excel: true, waAuto: true },
    blurb: "Untuk kos yang dibantu penjaga.",
  },
  plus: {
    tier: "plus", name: "Juragan Plus", monthly: 129000, maxRooms: 150, maxStaff: 10,
    features: { detector: true, booking: true, staff: true, excel: true, waAuto: true },
    blurb: "Untuk pemilik beberapa kos.",
  },
};
/** Bayar 12 bulan cukup membayar 10 bulan. */
export const yearlyPrice = (t: Tier) => PLANS[t].monthly * 10;
export const TRIAL_DAYS = 30;

export function effectivePlan(s: { plan: Tier; planUntil: string | null; trialUntil: string | null } | null | undefined, today: string): { def: PlanDef; trial: boolean; until: string | null } {
  if (s && s.plan !== "gratis" && s.planUntil && s.planUntil >= today) return { def: PLANS[s.plan], trial: false, until: s.planUntil };
  if (s?.trialUntil && s.trialUntil >= today) return { def: PLANS.plus, trial: true, until: s.trialUntil };
  return { def: PLANS.gratis, trial: false, until: null };
}

/** Masa aktif baru setelah membayar: disambung dari tanggal berakhir bila masih aktif, atau dari hari ini. */
export const extendUntil = (current: string | null, t: string, months: number) => {
  const from = current && current >= t ? addDays(current, 1) : t;
  const [y, m, d] = parts(from);
  return addDays(mk(y, m + months, d), -1);
};
