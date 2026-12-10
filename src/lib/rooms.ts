import type { PageCtx } from "@/lib/page";
import type { BRoom, WinState } from "@/components/building";

type R = PageCtx["rooms"][number];

/** Status tampilan satu kamar: kelas jendela dan labelnya. */
export function roomState(ctx: PageCtx, r: R): [WinState, string] {
  if (r.status === "inactive") return ["off", "Tidak disewakan"];
  const c = ctx.activeContractOfRoom(r.id);
  if (c) {
    if (ctx.invoices.some((i) => i.tenantId === c.tenantId && i.status !== "void" && i.due < ctx.today && (ctx.paid.get(i.id) || 0) < i.items.reduce((s, x) => s + x.amount, 0))) return ["telat", "Telat bayar"];
    return ["isi", c.endDate ? "Akan keluar" : "Terisi"];
  }
  if (r.status === "maintenance") return ["servis", "Perbaikan"];
  return ["kosong", "Kosong"];
}

export function buildingRooms(ctx: PageCtx, link = true): BRoom[] {
  return ctx.rooms.map((r) => {
    const [state, label] = roomState(ctx, r);
    const c = ctx.activeContractOfRoom(r.id);
    const who = c ? ctx.tenant(c.tenantId)?.name : "";
    return { number: r.number, floor: r.floor, state, label: who ? `${label}, ${who}` : label, href: link ? `/app/kamar/${r.id}` : undefined };
  });
}
