import "server-only";
import { cookies } from "next/headers";

export type Lang = "id" | "en";
/** Bahasa halaman publik dari cookie "lang". Dasbor tetap bahasa Indonesia. */
export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "en" ? "en" : "id";
}
