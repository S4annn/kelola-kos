import { describe, expect, it } from "vitest";
import { effectivePlan, extendUntil, yearlyPrice } from "./plans";
import { priceFor } from "./billing";

describe("paket", () => {
  it("masa aktif baru dihitung dari hari ini bila belum aktif", () => {
    expect(extendUntil(null, "2026-12-09", 1)).toBe("2027-01-08");
    expect(extendUntil("2026-11-01", "2026-12-09", 12)).toBe("2027-12-08");
  });
  it("masa aktif disambung bila masih aktif", () => {
    expect(extendUntil("2026-12-20", "2026-12-09", 1)).toBe("2027-01-20");
  });
  it("uji coba memberi Plus, paket berbayar menang atas uji coba, habis kembali Gratis", () => {
    expect(effectivePlan({ plan: "gratis", planUntil: null, trialUntil: "2026-12-31" }, "2026-12-09")).toMatchObject({ trial: true, def: { tier: "plus" } });
    expect(effectivePlan({ plan: "juragan", planUntil: "2027-01-01", trialUntil: "2026-12-31" }, "2026-12-09")).toMatchObject({ trial: false, def: { tier: "juragan" } });
    expect(effectivePlan({ plan: "juragan", planUntil: "2026-12-01", trialUntil: "2026-11-01" }, "2026-12-09").def.tier).toBe("gratis");
  });
  it("harga setahun sama dengan 10 bulan", () => expect(yearlyPrice("juragan")).toBe(590000));
  it("harga sewa memakai harga paket bila ada", () => {
    expect(priceFor(1000000, 6, { p6: 5500000 })).toBe(5500000);
    expect(priceFor(1000000, 4, { p6: 5500000 })).toBe(4000000);
    expect(priceFor(1000000, 3, {})).toBe(3000000);
  });
});
