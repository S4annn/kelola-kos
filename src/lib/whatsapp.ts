import "server-only";
import { decrypt } from "@/lib/crypto";
import type { OwnerSettings } from "@/db/schema";

/**
 * Pengirim WhatsApp lewat GOWA (go-whatsapp-web-multidevice) milik pemilik kos.
 * Antarmukanya dibuat umum supaya nanti bisa ditambah WhatsApp Cloud API resmi.
 */
export type WaResult = { ok: true } | { ok: false; error: string };
export type WaStatus = { ok: true; connected: boolean; loggedIn: boolean; jid: string } | { ok: false; error: string };

export const STAGE_OPTIONS: { v: number; label: string }[] = [
  { v: -3, label: "3 hari sebelum jatuh tempo" },
  { v: -1, label: "1 hari sebelum jatuh tempo" },
  { v: 0, label: "Pada hari jatuh tempo" },
  { v: 1, label: "1 hari terlambat" },
  { v: 3, label: "3 hari terlambat" },
  { v: 7, label: "7 hari terlambat" },
];
export const DEFAULT_STAGES = [-1, 3];
export const stageLabel = (v: number) => (v < 0 ? `H${v}` : v === 0 ? "Hari H" : `H+${v}`);

/** 0812..., +62 812..., 62812... menjadi 62812... ; kosong bila tidak masuk akal. */
export function normalizePhone(raw: string) {
  let d = (raw || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 10 && d.length <= 15 ? d : "";
}

/** Alamat server GOWA harus publik. Alamat lokal hanya diizinkan saat tes lokal. */
export function checkGowaUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { ok: false, error: "Alamat server tidak valid. Contoh: https://wa.domainmu.com" }; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "Alamat harus diawali https://" };
  const h = u.hostname;
  const local = h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h === "[::1]";
  if (local && process.env.ENABLE_DEV_LOGIN !== "1") return { ok: false, error: "Alamat lokal atau jaringan privat tidak bisa dihubungi dari server aplikasi. Pakai alamat publik VPS-mu." };
  return { ok: true, url: u.toString().replace(/\/$/, "") };
}

type Conf = { url: string; user: string; pass: string; device: string };
export function gowaConf(s: Pick<OwnerSettings, "gowaUrl" | "gowaUser" | "gowaPassEnc" | "gowaDevice">): Conf | null {
  if (!s.gowaUrl) return null;
  let pass = "";
  try { pass = s.gowaPassEnc ? decrypt(s.gowaPassEnc) : ""; } catch { return null; }
  return { url: s.gowaUrl.replace(/\/$/, ""), user: s.gowaUser || "", pass, device: s.gowaDevice || "" };
}

async function call(c: Conf, path: string, init: RequestInit = {}, ms = 15000) {
  const headers: Record<string, string> = { Accept: "application/json", ...(init.headers as Record<string, string>) };
  if (c.user || c.pass) headers.Authorization = "Basic " + Buffer.from(`${c.user}:${c.pass}`).toString("base64");
  if (c.device) headers["X-Device-Id"] = c.device;
  const res = await fetch(c.url + path, { ...init, headers, signal: AbortSignal.timeout(ms), cache: "no-store", redirect: "error" });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try { json = JSON.parse(text); } catch {}
  return { res, json, text };
}

const reason = (status: number, json: Record<string, unknown>, text: string) =>
  status === 401 ? "Username atau password server WhatsApp salah." :
  String(json.message || json.code || text || `HTTP ${status}`).slice(0, 200);

export async function gowaStatus(c: Conf, ms = 15000): Promise<WaStatus> {
  try {
    const { res, json, text } = await call(c, "/app/status", {}, ms);
    if (!res.ok) return { ok: false, error: reason(res.status, json, text) };
    const r = (json.results || {}) as { is_connected?: boolean; is_logged_in?: boolean; jid?: string };
    return { ok: true, connected: Boolean(r.is_connected), loggedIn: Boolean(r.is_logged_in), jid: r.jid || "" };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === "TimeoutError" ? "Server WhatsApp tidak menjawab." : "Server WhatsApp tidak bisa dihubungi. Cek alamatnya dan pastikan server menyala." };
  }
}

export async function gowaSend(c: Conf, phone: string, message: string): Promise<WaResult> {
  const n = normalizePhone(phone);
  if (!n) return { ok: false, error: "Nomor WhatsApp penghuni tidak valid" };
  try {
    const { res, json, text } = await call(c, "/send/message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: `${n}@s.whatsapp.net`, message }),
    });
    if (!res.ok || (json.code && json.code !== "SUCCESS")) return { ok: false, error: reason(res.status, json, text) };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === "TimeoutError" ? "Server WhatsApp tidak menjawab" : "Server WhatsApp tidak bisa dihubungi" };
  }
}
