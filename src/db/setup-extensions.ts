import { neon } from "@neondatabase/serverless";
import { loadLocalEnv } from "./load-env";

async function main() {
  loadLocalEnv();

  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error(
      [
        "❌ Thiếu DATABASE_URL trong .env.local.",
        "👉 Vào https://console.neon.tech tạo project PostgreSQL miễn phí, copy Connection String",
        '   rồi dán vào dòng DATABASE_URL="..." trong file .env.local.',
      ].join("\n")
    );
    process.exit(1);
  }

  console.log("🔌 Đang kết nối Neon PostgreSQL...");
  const sql = neon(url);

  const versionRows = await sql`SELECT version()`;
  console.log("✅ Kết nối thành công:", versionRows[0]?.version);

  console.log("🧩 Đang bật extensions: vector, unaccent, pg_trgm...");
  await sql`CREATE EXTENSION IF NOT EXISTS vector;`;
  await sql`CREATE EXTENSION IF NOT EXISTS unaccent;`;
  await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm;`;

  const extRows = await sql`
    SELECT extname, extversion
    FROM pg_extension
    WHERE extname IN ('vector', 'unaccent', 'pg_trgm')
    ORDER BY extname;
  `;

  console.log("✅ Các extension đã sẵn sàng trên Neon:");
  for (const row of extRows) {
    console.log(`   - ${row.extname} (v${row.extversion})`);
  }
}

main().catch((err) => {
  console.error("❌ Lỗi khi cấu hình Neon extensions:", err);
  process.exit(1);
});
