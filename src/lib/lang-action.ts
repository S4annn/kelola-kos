"use server";
import { cookies } from "next/headers";

export async function setLang(l: "id" | "en") {
  (await cookies()).set("lang", l === "en" ? "en" : "id", { path: "/", maxAge: 31536000, sameSite: "lax" });
}
