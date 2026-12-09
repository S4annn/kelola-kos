import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { requireProp, runEngine, loadAll, today } from "@/lib/server";
import { DEFAULT_TEMPLATES } from "@/lib/billing";
import type { StaffPerms } from "@/db/schema";

/** Konteks halaman dasbor: pengguna, kos aktif, peran, semua data kos. Aturan harian dijalankan sekali per permintaan. */
export const getPage = cache(async () => {
  const ctx = await requireProp();
  await runEngine(ctx.prop);
  const data = await loadAll(ctx.prop.id);
  const templates = { ...DEFAULT_TEMPLATES, ...(ctx.ownerSettings.templates || {}) };
  const t = today();
  const room = (id: string | null | undefined) => data.rooms.find((r) => r.id === id);
  const tenant = (id: string | null | undefined) => data.tenants.find((x) => x.id === id);
  const activeContractOfRoom = (roomId: string) => data.contracts.find((c) => c.roomId === roomId && c.status === "active");
  const activeContractOfTenant = (tenantId: string) => data.contracts.find((c) => c.tenantId === tenantId && c.status === "active");
  const onlinePay = Boolean(ctx.ownerSettings.midtransServerKeyEnc);
  return { ...ctx, ...data, templates, today: t, room, tenant, activeContractOfRoom, activeContractOfTenant, onlinePay };
});
export type PageCtx = Awaited<ReturnType<typeof getPage>>;

/** Halaman yang butuh izin tertentu: penjaga tanpa izin diarahkan ke beranda. */
export async function getPageWith(perm: keyof StaffPerms | "owner") {
  const ctx = await getPage();
  if (perm === "owner" ? ctx.role !== "owner" : !ctx.can(perm)) redirect("/app?e=izin");
  return ctx;
}
