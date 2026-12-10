// Membuat atau memperbarui tabel database sebelum build. Dijalankan otomatis oleh `npm run build`.
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const url = process.env.TURSO_DATABASE_URL;
if (!url) {
  console.log("[migrate] TURSO_DATABASE_URL kosong, lewati migrasi.");
  process.exit(0);
}
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("[migrate] Tabel database sudah terbaru.");
} catch (e) {
  console.error("[migrate] Gagal:", e?.cause?.message || e?.message || e);
  process.exit(1);
} finally {
  client.close();
}
