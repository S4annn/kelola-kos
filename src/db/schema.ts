import { sqliteTable, text, integer, real, primaryKey, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import type { AdapterAccountType } from "next-auth/adapters";
import type { Alloc, Item, TicketLog, CheckoutInfo } from "@/lib/billing";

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
  templates: text("templates", { mode: "json" }).$type<Partial<Record<"tagihan" | "telat" | "lunas", string>>>(),
  midtransServerKeyEnc: text("midtrans_server_key_enc"),
  midtransClientKey: text("midtrans_client_key"),
  midtransProduction: integer("midtrans_production", { mode: "boolean" }).notNull().default(false),
  midtransFeeToTenant: integer("midtrans_fee_to_tenant", { mode: "boolean" }).notNull().default(false),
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
    period: text("period").$type<"monthly" | "3m" | "6m" | "yearly">().notNull(),
    price: integer("price").notNull(),
    deposit: integer("deposit").notNull().default(0),
    dueDay: integer("due_day").notNull(),
    status: text("status").$type<"active" | "ended">().notNull().default("active"),
    depositHeld: integer("deposit_held").notNull().default(0),
    endDate: text("end_date"),
    noticeDate: text("notice_date"),
    checkout: text("checkout", { mode: "json" }).$type<CheckoutInfo>(),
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
    createdAt: created(),
  },
  (t) => [index("payment_prop_idx").on(t.propertyId)],
);

export const gatewayOrders = sqliteTable("gateway_order", {
  orderId: text("order_id").primaryKey(),
  invoiceId: text("invoice_id").notNull(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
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
