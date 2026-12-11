import bcrypt from "bcryptjs";
import { count } from "drizzle-orm";
import { loadLocalEnv } from "./load-env";
import { getDb } from "./index";
import { planets, sources, storyClusters, users } from "./schema";
import { MOCK_STORIES, PLANETS } from "../../shared/mock-data";
import { DEFAULT_SOURCES } from "../services/store";

async function main() {
  loadLocalEnv();

  const db = getDb();
  if (!db) {
    console.error("❌ Chưa có DATABASE_URL trong .env.local. Không thể chạy seed.");
    process.exit(1);
  }

  console.log("🌱 Bắt đầu seed dữ liệu chuẩn lên Neon PostgreSQL...");

  // 1. Seed / sync Planets metadata
  for (const [idx, p] of PLANETS.entries()) {
    await db
      .insert(planets)
      .values({
        slug: p.slug,
        nameVi: p.nameVi,
        nameEn: p.nameEn,
        colorHex: p.colorHex,
        sortOrder: idx,
      })
      .onConflictDoUpdate({
        target: planets.slug,
        set: {
          nameVi: p.nameVi,
          nameEn: p.nameEn,
          colorHex: p.colorHex,
          sortOrder: idx,
        },
      });
  }

  const planetRows = await db.select().from(planets);
  const planetIdBySlug = new Map(planetRows.map((p) => [p.slug, p.id]));
  console.log(`✅ Planets: ${planetRows.length} chủ đề sẵn sàng.`);

  // 2. Seed RSS Sources
  const sourceValues = DEFAULT_SOURCES.flatMap((s) => {
    const planetId = planetIdBySlug.get(s.planetSlug);
    if (!planetId) return [];
    let domain = "rss.local";
    try {
      domain = new URL(s.url).hostname;
    } catch {
      // keep default
    }
    return [
      {
        name: s.name,
        domain,
        feedUrl: s.url,
        sourceType: "RSS" as const,
        planetId,
        isActive: s.active,
        lastStatus: s.lastStatus,
      },
    ];
  });

  if (sourceValues.length > 0) {
    await db
      .insert(sources)
      .values(sourceValues)
      .onConflictDoNothing({ target: sources.feedUrl });
  }
  const sourceRows = await db.select().from(sources);
  console.log(`✅ Sources: ${sourceRows.length} nguồn RSS/API sẵn sàng.`);

  // 3. Seed Demo Accounts (Admin & User)
  const adminHash = bcrypt.hashSync("Admin@123456", 10);
  const userHash = bcrypt.hashSync("Demo@123456", 10);

  await db
    .insert(users)
    .values([
      {
        publicId: "ZP-000001",
        username: "admin",
        email: "admin@genznews.app",
        passwordHash: adminHash,
        role: "ADMIN",
        displayName: "Admin Mission Control",
        bio: "System Administrator",
        preferredLocale: "VI",
        onboardingCompleted: true,
      },
      {
        publicId: "ZP-849201",
        username: "minhduc_dev",
        email: "demo@genznews.app",
        passwordHash: userHash,
        role: "USER",
        displayName: "Nguyễn Minh Đức",
        bio: "Fullstack Developer · Ho Chi Minh City",
        preferredLocale: "VI",
        onboardingCompleted: true,
        streakCount: 5,
      },
    ])
    .onConflictDoNothing();
  console.log("✅ Users: Tài khoản demo (admin@genznews.app & demo@genznews.app) sẵn sàng.");

  // 4. Seed or enrich Initial Story Clusters
  for (const st of MOCK_STORIES) {
    const planetId = planetIdBySlug.get(st.planetSlug);
    if (!planetId) continue;

    await db
      .insert(storyClusters)
      .values({
        slug: st.slug,
        planetId,
        title: st.title,
        titleUnaccent: st.titleUnaccent,
        coverImageUrl: st.coverImageUrl,
        tldrBullets: st.tldrVi,
        eli5Summary: st.eli5Vi,
        whyItMatters: st.whyItMattersVi || st.eli5Vi,
        deepDiveJson: st.deepDiveVi,
        translationsJson: {
          en: {
            title: st.titleEn,
            tldrBullets: st.tldrEn,
            eli5Summary: st.eli5En,
            whyItMatters: st.whyItMattersEn || st.eli5En,
            deepDiveJson: st.deepDiveEn,
          },
        },
        heatScore: st.heatScore,
        sourceCount: st.sourceCount,
        status: "PUBLISHED",
        tier: "HOT",
      })
      .onConflictDoUpdate({
        target: storyClusters.slug,
        set: {
          tldrBullets: st.tldrVi,
          eli5Summary: st.eli5Vi,
          whyItMatters: st.whyItMattersVi || st.eli5Vi,
          deepDiveJson: st.deepDiveVi,
          translationsJson: {
            en: {
              title: st.titleEn,
              tldrBullets: st.tldrEn,
              eli5Summary: st.eli5En,
              whyItMatters: st.whyItMattersEn || st.eli5En,
              deepDiveJson: st.deepDiveEn,
            },
          },
        },
      });
  }
  const [{ value: existingStoryCount }] = await db
    .select({ value: count() })
    .from(storyClusters);
  console.log(`✅ Stories: ${existingStoryCount} cụm tin sẵn sàng (đã cập nhật 3 tầng nội dung).`);

  console.log("🎉 Hoàn tất seed Neon PostgreSQL!");
}

main().catch((err) => {
  console.error("❌ Lỗi khi seed database:", err);
  process.exit(1);
});
