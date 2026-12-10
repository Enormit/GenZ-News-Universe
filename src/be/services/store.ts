import fs from "fs";
import path from "path";
import { MOCK_STORIES, StoryPreview } from "@/shared/mock-data";
import { decryptSecret, encryptSecret } from "./crypto";

export interface RssSourceConfig {
  id: string;
  name: string;
  url: string;
  planetSlug: string;
  active: boolean;
  lastStatus: string;
  articleCount: number;
}

interface RuntimeStoreData {
  encryptedGeminiKey?: string;
  sources: RssSourceConfig[];
  stories: StoryPreview[];
  aiCallsToday: number;
  lastSyncedAt?: string;
}

export const DEFAULT_SOURCES: RssSourceConfig[] = [
  // Công nghệ & AI
  {
    id: "src-vnexpress-tech",
    name: "VnExpress Số Hóa",
    url: "https://vnexpress.net/rss/so-hoa.rss",
    planetSlug: "ai-tech",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-genk",
    name: "GenK",
    url: "https://genk.vn/rss/home.rss",
    planetSlug: "ai-tech",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-techcrunch",
    name: "TechCrunch",
    url: "https://techcrunch.com/feed/",
    planetSlug: "ai-tech",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-theverge",
    name: "The Verge",
    url: "https://www.theverge.com/rss/index.xml",
    planetSlug: "ai-tech",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Sài Gòn & Đời sống
  {
    id: "src-vnexpress-news",
    name: "VnExpress Thời Sự",
    url: "https://vnexpress.net/rss/thoi-su.rss",
    planetSlug: "saigon",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-tuoitre",
    name: "Tuổi Trẻ Online",
    url: "https://tuoitre.vn/rss/tin-moi-nhat.rss",
    planetSlug: "saigon",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-thanhnien",
    name: "Thanh Niên",
    url: "https://thanhnien.vn/rss/home.rss",
    planetSlug: "saigon",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Tài chính
  {
    id: "src-vnexpress-biz",
    name: "VnExpress Kinh Doanh",
    url: "https://vnexpress.net/rss/kinh-doanh.rss",
    planetSlug: "finance",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-cafef",
    name: "CafeF",
    url: "https://cafef.vn/trang-chu.rss",
    planetSlug: "finance",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Sự nghiệp & Dev
  {
    id: "src-hn",
    name: "Hacker News",
    url: "https://hnrss.org/frontpage",
    planetSlug: "career",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  {
    id: "src-devto",
    name: "DEV Community",
    url: "https://dev.to/feed",
    planetSlug: "career",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Giải trí
  {
    id: "src-vnexpress-ent",
    name: "VnExpress Giải Trí",
    url: "https://vnexpress.net/rss/giai-tri.rss",
    planetSlug: "culture",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Gaming
  {
    id: "src-ign",
    name: "IGN Gaming",
    url: "https://feeds.feedburner.com/ign/all",
    planetSlug: "gaming",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Giáo dục
  {
    id: "src-vnexpress-edu",
    name: "VnExpress Giáo Dục",
    url: "https://vnexpress.net/rss/giao-duc.rss",
    planetSlug: "education",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Thể thao
  {
    id: "src-vnexpress-sports",
    name: "VnExpress Thể Thao",
    url: "https://vnexpress.net/rss/the-thao.rss",
    planetSlug: "sports",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Sức khỏe
  {
    id: "src-vnexpress-health",
    name: "VnExpress Sức Khỏe",
    url: "https://vnexpress.net/rss/suc-khoe.rss",
    planetSlug: "health",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
  // Thế giới
  {
    id: "src-vnexpress-world",
    name: "VnExpress Thế Giới",
    url: "https://vnexpress.net/rss/the-gioi.rss",
    planetSlug: "world",
    active: true,
    lastStatus: "READY",
    articleCount: 0,
  },
];

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_FILE = path.join(DATA_DIR, "runtime-store.json");

function ensureStore(): RuntimeStoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as RuntimeStoreData;
      if (parsed && Array.isArray(parsed.stories) && Array.isArray(parsed.sources)) {
        const existingUrls = new Set(parsed.sources.map((s) => s.url));
        const missingDefaults = DEFAULT_SOURCES.filter((d) => !existingUrls.has(d.url));
        if (missingDefaults.length > 0) {
          parsed.sources = [...parsed.sources, ...missingDefaults];
          writeStore(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // Fall through to default store
  }

  return {
    sources: DEFAULT_SOURCES,
    stories: MOCK_STORIES,
    aiCallsToday: 0,
  };
}

function writeStore(data: RuntimeStoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Ignore write failures in read-only serverless environments
  }
}

export function getStoreSnapshot(): RuntimeStoreData {
  return ensureStore();
}

export function getActiveGeminiKey(): { key: string | null; source: "admin_encrypted" | "env" | "none" } {
  const data = ensureStore();
  if (data.encryptedGeminiKey) {
    try {
      const decrypted = decryptSecret(data.encryptedGeminiKey);
      if (decrypted.trim()) {
        return { key: decrypted.trim(), source: "admin_encrypted" };
      }
    } catch {
      // Fallback to env if decryption fails
    }
  }
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  return { key: null, source: "none" };
}

export function saveAdminGeminiKey(plainKey: string): void {
  const data = ensureStore();
  data.encryptedGeminiKey = encryptSecret(plainKey.trim());
  writeStore(data);
}

export function clearAdminGeminiKey(): void {
  const data = ensureStore();
  delete data.encryptedGeminiKey;
  writeStore(data);
}

export function getSources(): RssSourceConfig[] {
  return ensureStore().sources;
}

export function saveSources(sources: RssSourceConfig[]): void {
  const data = ensureStore();
  data.sources = sources;
  writeStore(data);
}

export function getStories(): StoryPreview[] {
  return ensureStore().stories;
}

export function prependStories(newStories: StoryPreview[]): void {
  const data = ensureStore();
  const existingSlugs = new Set(data.stories.map((s) => s.slug));
  const uniqueNew = newStories.filter((s) => !existingSlugs.has(s.slug));
  data.stories = [...uniqueNew, ...data.stories].slice(0, 80);
  data.lastSyncedAt = new Date().toISOString();
  writeStore(data);
}

export function replaceStories(stories: StoryPreview[]): void {
  const data = ensureStore();
  data.stories = stories.slice(0, 80);
  writeStore(data);
}

export function incrementAiCalls(by = 1): void {
  const data = ensureStore();
  data.aiCallsToday = (data.aiCallsToday || 0) + by;
  writeStore(data);
}
