import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { token } from "@/lib/crypto";

/** Login uji untuk pengujian lokal saja. Mati kecuali ENABLE_DEV_LOGIN=1 dan diakses dari localhost. */
export async function POST(req: NextRequest) {
  const host = req.headers.get("host") || "";
  if (process.env.ENABLE_DEV_LOGIN !== "1" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const staff = (await req.formData().catch(() => null))?.get("as") === "staff";
  const email = staff ? "penjaga@juragankos.test" : "uji@juragankos.test";
  let [u] = await db.select().from(users).where(eq(users.email, email));
  if (!u) [u] = await db.insert(users).values({ email, name: staff ? "Penjaga Uji" : "Pemilik Uji" }).returning();
  const sessionToken = token(32);
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24);
  await db.insert(sessions).values({ sessionToken, userId: u.id, expires });
  const res = NextResponse.redirect(new URL("/app", req.url), 303);
  res.cookies.set("authjs.session-token", sessionToken, { httpOnly: true, sameSite: "lax", path: "/", expires });
  return res;
}
