import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  real,
  timestamp,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core";

// ─── Enums ────────────────────────────────────────────────────────────────────
export const userRoleEnum = pgEnum("user_role", ["USER", "ADMIN"]);
export const localeEnum = pgEnum("locale", ["VI", "EN"]);
export const toneEnum = pgEnum("reading_tone", ["TLDR", "ELI5", "DEEP"]);
export const oauthProviderEnum = pgEnum("oauth_provider", ["google", "facebook", "github"]);
export const sourceTypeEnum = pgEnum("source_type", ["RSS", "REDDIT", "HN", "YT"]);
export const sentimentEnum = pgEnum("sentiment", ["POSITIVE", "NEUTRAL", "CONTROVERSIAL"]);
export const storyStatusEnum = pgEnum("story_status", ["PUBLISHED", "DRAFT", "HIDDEN"]);
export const dataTierEnum = pgEnum("data_tier", ["HOT", "WARM", "COLD"]);
export const interactionActionEnum = pgEnum("interaction_action", [
  "VIEW",
  "LIKE",
  "DISLIKE",
  "SWIPE_RIGHT",
  "SWIPE_LEFT",
  "SHARE",
]);
export const friendshipStatusEnum = pgEnum("friendship_status", [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "BLOCKED",
]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "FRIEND_REQUEST",
  "FRIEND_ACCEPT",
  "STORY_TAG",
  "SECURITY_ALERT",
  "PASSWORD_90D",
  "SUPERNOVA",
]);
export const aiOperationEnum = pgEnum("ai_operation", [
  "SUMMARIZE",
  "EMBED",
  "CHAT",
  "TRANSLATE",
  "QUERY_REWRITE",
]);

// ─── Group 1: Identity, Security & Devices ────────────────────────────────────
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    publicId: varchar("public_id", { length: 16 }).notNull().unique(), // e.g., ZP-849201
    username: varchar("username", { length: 32 }).notNull().unique(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash"),
    passwordChangedAt: timestamp("password_changed_at").defaultNow(),
    passwordReminderSnoozedUntil: timestamp("password_reminder_snoozed_until"),
    role: userRoleEnum("role").default("USER").notNull(),
    displayName: varchar("display_name", { length: 80 }).notNull(),
    avatarUrl: text("avatar_url"),
    bio: varchar("bio", { length: 240 }),
    preferredLocale: localeEnum("preferred_locale").default("VI").notNull(),
    onboardingCompleted: boolean("onboarding_completed").default(false).notNull(),
    preferredTone: toneEnum("preferred_tone").default("TLDR").notNull(),
    userInterestEmbedding: vector("user_interest_embedding", { dimensions: 768 }),
    streakCount: integer("streak_count").default(0).notNull(),
    lastActiveAt: timestamp("last_active_at").defaultNow().notNull(),
    emailReengageDays: integer("email_reengage_days").default(3).notNull(),
    lastReengageSentAt: timestamp("last_reengage_sent_at"),
    isBanned: boolean("is_banned").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_users_public_id").on(t.publicId),
    uniqueIndex("idx_users_username").on(t.username),
    index("idx_users_inactive_mail").on(t.lastActiveAt, t.lastReengageSentAt),
  ]
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: oauthProviderEnum("provider").notNull(),
    providerAccountId: varchar("provider_account_id", { length: 255 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("idx_oauth_provider_account").on(t.provider, t.providerAccountId)]
);

export const userSessions = pgTable(
  "user_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    deviceName: varchar("device_name", { length: 120 }).notNull(),
    browser: varchar("browser", { length: 64 }),
    os: varchar("os", { length: 64 }),
    ipAddress: varchar("ip_address", { length: 64 }),
    location: varchar("location", { length: 120 }),
    lastUsedAt: timestamp("last_used_at").defaultNow().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_sessions_user").on(t.userId, t.revokedAt)]
);

export const user2fa = pgTable("user_2fa", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  isEnabled: boolean("is_enabled").default(false).notNull(),
  secretEncrypted: text("secret_encrypted").notNull(),
  backupCodesHash: jsonb("backup_codes_hash").$type<string[]>().notNull(),
  enabledAt: timestamp("enabled_at"),
});

export const passwordHistory = pgTable(
  "password_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_pass_hist_user").on(t.userId, t.createdAt)]
);

// ─── Group 2: News, AI Clustering & Data Lifecycle Tiering ───────────────────
export const planets = pgTable("planets", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  nameVi: varchar("name_vi", { length: 80 }).notNull(),
  nameEn: varchar("name_en", { length: 80 }).notNull(),
  descriptionVi: text("description_vi"),
  descriptionEn: text("description_en"),
  colorHex: varchar("color_hex", { length: 16 }).default("#8B5CF6").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const sources = pgTable("sources", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  domain: varchar("domain", { length: 120 }).notNull(),
  feedUrl: text("feed_url").notNull().unique(),
  sourceType: sourceTypeEnum("source_type").default("RSS").notNull(),
  planetId: uuid("planet_id")
    .notNull()
    .references(() => planets.id, { onDelete: "restrict" }),
  isActive: boolean("is_active").default(true).notNull(),
  crawlIntervalMin: integer("crawl_interval_min").default(30).notNull(),
  lastCrawledAt: timestamp("last_crawled_at"),
  lastStatus: varchar("last_status", { length: 32 }),
  errorLog: text("error_log"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type DeepDiveContent = {
  facts: string[];
  perspectives: string[];
  outlook?: string;
};

export type StoryTranslations = {
  en?: {
    title: string;
    tldrBullets: string[];
    eli5Summary: string;
    whyItMatters: string;
    deepDiveJson?: DeepDiveContent;
  };
};

export const storyClusters = pgTable(
  "story_clusters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    planetId: uuid("planet_id")
      .notNull()
      .references(() => planets.id, { onDelete: "restrict" }),
    title: varchar("title", { length: 240 }).notNull(),
    titleUnaccent: text("title_unaccent").notNull(),
    coverImageUrl: text("cover_image_url"),
    tldrBullets: jsonb("tldr_bullets").$type<string[]>().notNull(),
    eli5Summary: text("eli5_summary").notNull(),
    deepDiveJson: jsonb("deep_dive_json").$type<DeepDiveContent>(),
    whyItMatters: text("why_it_matters").notNull(),
    translationsJson: jsonb("translations_json").$type<StoryTranslations>(),
    sentiment: sentimentEnum("sentiment").default("NEUTRAL").notNull(),
    heatScore: real("heat_score").default(1.0).notNull(),
    sourceCount: integer("source_count").default(1).notNull(),
    isPinned: boolean("is_pinned").default(false).notNull(),
    status: storyStatusEnum("status").default("PUBLISHED").notNull(),
    tier: dataTierEnum("tier").default("HOT").notNull(),
    archiveR2Key: varchar("archive_r2_key", { length: 255 }),
    embedding: vector("embedding", { dimensions: 768 }), // Pruned to NULL after 14d (WARM)
    publishedAt: timestamp("published_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_clusters_planet_cursor").on(t.planetId, t.publishedAt, t.id),
    index("idx_clusters_tier_date").on(t.tier, t.publishedAt),
    index("idx_clusters_heat").on(t.heatScore),
  ]
);

export const sourceArticles = pgTable(
  "source_articles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clusterId: uuid("cluster_id")
      .notNull()
      .references(() => storyClusters.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    originalTitle: text("original_title").notNull(),
    originalUrl: text("original_url").notNull().unique(),
    urlHash: varchar("url_hash", { length: 64 }).notNull(),
    publishedAt: timestamp("published_at").defaultNow().notNull(),
  },
  (t) => [index("idx_articles_cluster").on(t.clusterId)]
);

export const storyChatMessages = pgTable(
  "story_chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clusterId: uuid("cluster_id")
      .notNull()
      .references(() => storyClusters.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 16 }).notNull(), // "user" | "assistant"
    content: text("content").notNull(),
    citations: jsonb("citations").$type<{ index: number; title: string; url: string }[]>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_chat_user_cluster").on(t.userId, t.clusterId, t.createdAt)]
);

// ─── Group 3: Personalization, Social Friends & Tagging ───────────────────────
export const userPlanets = pgTable(
  "user_planets",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planetId: uuid("planet_id")
      .notNull()
      .references(() => planets.id, { onDelete: "cascade" }),
    weight: real("weight").default(1.0).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.planetId] })]
);

export const userInteractions = pgTable(
  "user_interactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clusterId: uuid("cluster_id")
      .notNull()
      .references(() => storyClusters.id, { onDelete: "cascade" }),
    action: interactionActionEnum("action").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_interactions_user").on(t.userId, t.createdAt)]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clusterId: uuid("cluster_id")
      .notNull()
      .references(() => storyClusters.id, { onDelete: "cascade" }),
    collectionName: varchar("collection_name", { length: 64 }).default("Default").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("idx_bookmark_unique").on(t.userId, t.clusterId)]
);

export const friendships = pgTable(
  "friendships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addresseeId: uuid("addressee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: friendshipStatusEnum("status").default("PENDING").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("idx_friendship_pair").on(t.requesterId, t.addresseeId)]
);

export const storyTags = pgTable(
  "story_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clusterId: uuid("cluster_id")
      .notNull()
      .references(() => storyClusters.id, { onDelete: "cascade" }),
    taggerId: uuid("tagger_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taggedUserId: uuid("tagged_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    note: varchar("note", { length: 280 }),
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_tags_cluster_users").on(t.clusterId, t.taggedUserId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    actionUrl: varchar("action_url", { length: 255 }),
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_notif_user_read").on(t.userId, t.isRead, t.createdAt)]
);

// ─── Group 4: Admin, System Settings & Telemetry ──────────────────────────────
export const systemSettings = pgTable("system_settings", {
  key: varchar("key", { length: 80 }).primaryKey(), // e.g., "GEMINI_API_KEY_ENCRYPTED"
  valueEncrypted: text("value_encrypted").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const aiUsageLogs = pgTable(
  "ai_usage_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    operation: aiOperationEnum("operation").notNull(),
    model: varchar("model", { length: 64 }).notNull(),
    promptTokens: integer("prompt_tokens").default(0).notNull(),
    completionTokens: integer("completion_tokens").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_ai_usage_date").on(t.createdAt)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: varchar("action", { length: 80 }).notNull(),
    targetType: varchar("target_type", { length: 64 }).notNull(),
    targetId: varchar("target_id", { length: 120 }),
    metadata: jsonb("metadata"),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_audit_created").on(t.createdAt)]
);
