import { sqliteTable, text, integer, real, primaryKey, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import type { AdapterAccountType } from "next-auth/adapters";
import type { Alloc, Item, TicketLog, CheckoutInfo } from "@/lib/billing";
import { randomBytes } from "node:crypto";
const rnd = () => randomBytes(18).toString("base64url");

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const created = () => text("created_at").notNull().$defaultFn(() => new Date().toISOString());

/* ---------- Auth.js ---------- */
export const users = sqliteTable("user", {
  id: id(),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: integer("emailVerified", { mode: "timestamp_ms" }),
  image: text("image"),
});

export const accounts = sqliteTable(
  "account",
  {
    userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (a) => [primaryKey({ columns: [a.provider, a.providerAccountId] })],
);

export const sessions = sqliteTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
});

export const verificationTokens = sqliteTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
  },
  (v) => [primaryKey({ columns: [v.identifier, v.token] })],
);

/* ---------- Pemilik ---------- */
export const ownerSettings = sqliteTable("owner_settings", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  activePropertyId: text("active_property_id"),
  templates: text("templates", { mode: "json" }).$type<Partial<Record<"tagihan" | "telat" | "lunas" | "pengingat", string>>>(),
  midtransServerKeyEnc: text("midtrans_server_key_enc"),
  midtransClientKey: text("midtrans_client_key"),
  midtransProduction: integer("midtrans_production", { mode: "boolean" }).notNull().default(false),
  midtransFeeToTenant: integer("midtrans_fee_to_tenant", { mode: "boolean" }).notNull().default(false),
  plan: text("plan").$type<"gratis" | "juragan" | "plus">().notNull().default("gratis"),
  planUntil: text("plan_until"),
  trialUntil: text("trial_until"),
  digestEmail: integer("digest_email", { mode: "boolean" }).notNull().default(true),
  // WhatsApp otomatis lewat server GOWA milik pemilik
  waAuto: integer("wa_auto", { mode: "boolean" }).notNull().default(false),
  gowaUrl: text("gowa_url"),
  gowaUser: text("gowa_user"),
  gowaPassEnc: text("gowa_pass_enc"),
  gowaDevice: text("gowa_device"),
  waStages: text("wa_stages", { mode: "json" }).$type<number[]>(),
});

/* ---------- Kos ---------- */
export const properties = sqliteTable(
  "property",
  {
    id: id(),
    ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: text("address").notNull().default(""),
    phone: text("phone").notNull().default(""),
    gender: text("gender").notNull().default("campur"),
    dueMode: text("due_mode").$type<"move_in" | "fixed">().notNull().default("move_in"),
    dueDay: integer("due_day").notNull().default(5),
    graceDays: integer("grace_days").notNull().default(3),
    lateType: text("late_type").$type<"none" | "flat" | "per_day">().notNull().default("none"),
    lateValue: integer("late_value").notNull().default(0),
    lateCap: integer("late_cap").notNull().default(0),
    bank: text("bank").notNull().default(""),
    elecRate: integer("elec_rate").notNull().default(1500),
    waterRate: integer("water_rate").notNull().default(0),
    noticeRule: integer("notice_rule", { mode: "boolean" }).notNull().default(true),
    rules: text("rules").notNull().default(""),
    slug: text("slug").unique(),
    isPublic: integer("is_public", { mode: "boolean" }).notNull().default(false),
    description: text("description").notNull().default(""),
    dpAmount: integer("dp_amount").notNull().default(0),
    demo: integer("demo", { mode: "boolean" }).notNull().default(false),
    createdAt: created(),
  },
  (t) => [index("property_owner_idx").on(t.ownerId)],
);

export const roomTypes = sqliteTable("room_type", {
  id: id(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  deposit: integer("deposit").notNull().default(0),
  p3: integer("p3").notNull().default(0),
  p6: integer("p6").notNull().default(0),
  p12: integer("p12").notNull().default(0),
  facilities: text("facilities").notNull().default(""),
});

export const rooms = sqliteTable(
  "room",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    typeId: text("type_id").references(() => roomTypes.id, { onDelete: "set null" }),
    number: text("number").notNull(),
    floor: integer("floor").notNull().default(1),
    status: text("status").$type<"vacant" | "maintenance" | "inactive">().notNull().default("vacant"),
    priceOverride: integer("price_override").notNull().default(0),
    statusSince: text("status_since"),
  },
  (t) => [uniqueIndex("room_number_uq").on(t.propertyId, t.number)],
);

export const tenants = sqliteTable(
  "tenant",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    job: text("job").notNull().default(""),
    origin: text("origin").notNull().default(""),
    plate: text("plate").notNull().default(""),
    emName: text("em_name").notNull().default(""),
    emPhone: text("em_phone").notNull().default(""),
    notes: text("notes").notNull().default(""),
    portalToken: text("portal_token").notNull().unique().$defaultFn(rnd),
    createdAt: created(),
  },
  (t) => [index("tenant_prop_idx").on(t.propertyId)],
);

export const contracts = sqliteTable(
  "contract",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    tenantId: text("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    roomId: text("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
    start: text("start").notNull(),
    months: integer("months").notNull().default(1),
    price: integer("price").notNull(),
    deposit: integer("deposit").notNull().default(0),
    dueDay: integer("due_day").notNull(),
    status: text("status").$type<"active" | "ended">().notNull().default("active"),
    depositHeld: integer("deposit_held").notNull().default(0),
    endDate: text("end_date"),
    noticeDate: text("notice_date"),
    checkout: text("checkout", { mode: "json" }).$type<CheckoutInfo>(),
    noticeRequest: text("notice_request", { mode: "json" }).$type<{ date: string; at: string; note: string }>(),
    createdAt: created(),
  },
  (t) => [index("contract_prop_idx").on(t.propertyId)],
);

export const invoices = sqliteTable(
  "invoice",
  {
    id: text("id").primaryKey(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    contractId: text("contract_id").notNull(),
    tenantId: text("tenant_id").notNull(),
    roomId: text("room_id").notNull(),
    no: text("no").notNull(),
    type: text("type").$type<"rent" | "other" | "checkout">().notNull(),
    periodStart: text("period_start").notNull().default(""),
    periodEnd: text("period_end").notNull().default(""),
    due: text("due").notNull(),
    items: text("items", { mode: "json" }).$type<Item[]>().notNull(),
    status: text("status").$type<"open" | "void">().notNull().default("open"),
    voidReason: text("void_reason"),
    waived: integer("waived", { mode: "boolean" }).notNull().default(false),
    payToken: text("pay_token").notNull().unique(),
    createdAt: created(),
  },
  (t) => [index("invoice_prop_idx").on(t.propertyId, t.due)],
);

export const payments = sqliteTable(
  "payment",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    tenantId: text("tenant_id").notNull(),
    no: text("no").notNull(),
    amount: integer("amount").notNull(),
    date: text("date").notNull(),
    method: text("method").$type<"tunai" | "transfer" | "qris" | "online" | "deposit">().notNull(),
    note: text("note").notNull().default(""),
    alloc: text("alloc", { mode: "json" }).$type<Alloc[]>().notNull(),
    status: text("status").$type<"ok" | "reversed">().notNull().default("ok"),
    reverseReason: text("reverse_reason"),
    gatewayRef: text("gateway_ref").unique(),
    gatewayFee: integer("gateway_fee").notNull().default(0),
    receiptCode: text("receipt_code").notNull().unique(),
    recordedBy: text("recorded_by"),
    handoverId: text("handover_id"),
    createdAt: created(),
  },
  (t) => [index("payment_prop_idx").on(t.propertyId)],
);

export const gatewayOrders = sqliteTable("gateway_order", {
  orderId: text("order_id").primaryKey(),
  kind: text("kind").$type<"invoice" | "booking" | "plan">().notNull().default("invoice"),
  invoiceId: text("invoice_id"),
  bookingId: text("booking_id"),
  userId: text("user_id"),
  planTier: text("plan_tier"),
  planMonths: integer("plan_months"),
  propertyId: text("property_id").references(() => properties.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  fee: integer("fee").notNull().default(0),
  status: text("status").notNull().default("pending"),
  redirectUrl: text("redirect_url"),
  createdAt: created(),
  updatedAt: text("updated_at"),
});

export const expenses = sqliteTable(
  "expense",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    category: text("category").notNull(),
    amount: integer("amount").notNull(),
    description: text("description").notNull().default(""),
    ticketId: text("ticket_id"),
    createdAt: created(),
  },
  (t) => [index("expense_prop_idx").on(t.propertyId, t.date)],
);

export const tickets = sqliteTable("ticket", {
  id: id(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  roomId: text("room_id"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  urgency: text("urgency").$type<"low" | "normal" | "high">().notNull().default("normal"),
  status: text("status").$type<"new" | "work" | "wait" | "done" | "rejected">().notNull().default("new"),
  cost: integer("cost").notNull().default(0),
  expenseId: text("expense_id"),
  source: text("source").$type<"owner" | "staff" | "tenant">().notNull().default("owner"),
  tenantId: text("tenant_id"),
  log: text("log", { mode: "json" }).$type<TicketLog[]>().notNull(),
  createdAt: text("created_at").notNull(),
  doneAt: text("done_at"),
});

export const notices = sqliteTable("notice", {
  id: id(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  date: text("date").notNull(),
});

export const meters = sqliteTable("meter", {
  id: id(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  roomId: text("room_id").notNull(),
  contractId: text("contract_id").notNull(),
  kind: text("kind").$type<"electricity" | "water">().notNull(),
  start: real("start").notNull(),
  end: real("end").notNull(),
  rate: integer("rate").notNull(),
  amount: integer("amount").notNull(),
  date: text("date").notNull(),
});

/* ---------- Penjaga, aktivitas, kejanggalan ---------- */
export type StaffPerms = { checkin: boolean; payment: boolean; billing: boolean; expense: boolean; finance: boolean; rooms: boolean; tickets: boolean; notices: boolean };
export const members = sqliteTable(
  "member",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    perms: text("perms", { mode: "json" }).$type<StaffPerms>().notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: created(),
  },
  (t) => [uniqueIndex("member_uq").on(t.propertyId, t.email)],
);

export const activity = sqliteTable(
  "activity",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    actorId: text("actor_id"),
    actorName: text("actor_name").notNull().default(""),
    role: text("role").$type<"owner" | "staff" | "tenant" | "system">().notNull(),
    action: text("action").notNull(),
    summary: text("summary").notNull(),
    entity: text("entity"),
    entityId: text("entity_id"),
    amount: integer("amount"),
    at: text("at").notNull().$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("activity_prop_idx").on(t.propertyId, t.at)],
);

export const alerts = sqliteTable(
  "alert",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    kind: text("kind").notNull(),
    severity: text("severity").$type<"high" | "medium" | "low">().notNull(),
    title: text("title").notNull(),
    detail: text("detail").notNull().default(""),
    href: text("href"),
    amount: integer("amount"),
    createdAt: created(),
    reviewedAt: text("reviewed_at"),
    reviewedBy: text("reviewed_by"),
    emailedAt: text("emailed_at"),
  },
  (t) => [uniqueIndex("alert_key_uq").on(t.propertyId, t.key)],
);

export const handovers = sqliteTable("handover", {
  id: id(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  staffUserId: text("staff_user_id").notNull(),
  amount: integer("amount").notNull(),
  paymentIds: text("payment_ids", { mode: "json" }).$type<string[]>().notNull(),
  receivedBy: text("received_by").notNull(),
  note: text("note").notNull().default(""),
  createdAt: created(),
});

export const bookings = sqliteTable(
  "booking",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    typeId: text("type_id"),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    moveIn: text("move_in").notNull(),
    months: integer("months").notNull().default(1),
    note: text("note").notNull().default(""),
    status: text("status").$type<"new" | "approved" | "rejected" | "converted" | "cancelled">().notNull().default("new"),
    dpAmount: integer("dp_amount").notNull().default(0),
    dpPaid: integer("dp_paid").notNull().default(0),
    dpRef: text("dp_ref"),
    token: text("token").notNull().unique().$defaultFn(rnd),
    tenantId: text("tenant_id"),
    createdAt: created(),
  },
  (t) => [index("booking_prop_idx").on(t.propertyId)],
);

export type Property = typeof properties.$inferSelect;
export type RoomType = typeof roomTypes.$inferSelect;
export type Room = typeof rooms.$inferSelect;
export type Tenant = typeof tenants.$inferSelect;
export type Contract = typeof contracts.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type Notice = typeof notices.$inferSelect;
export type Meter = typeof meters.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Activity = typeof activity.$inferSelect;
export type Alert = typeof alerts.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type OwnerSettings = typeof ownerSettings.$inferSelect;

/** Riwayat pengingat WhatsApp otomatis. Satu tagihan hanya dikirimi satu pesan per tahap. */
export const waLogs = sqliteTable(
  "wa_log",
  {
    id: id(),
    propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
    invoiceId: text("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
    tenantId: text("tenant_id"),
    stage: integer("stage").notNull(),
    phone: text("phone").notNull().default(""),
    status: text("status").$type<"sent" | "failed" | "skipped">().notNull(),
    error: text("error").notNull().default(""),
    at: text("at").notNull().$defaultFn(() => new Date().toISOString()),
  },
  (t) => [uniqueIndex("wa_log_inv_stage").on(t.invoiceId, t.stage)],
);
export type WaLog = typeof waLogs.$inferSelect;
