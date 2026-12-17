"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame,
  Sparkles,
  ExternalLink,
  Lock,
  ArrowRight,
  CheckCircle2,
  Bookmark,
  UserPlus,
  Share2,
  Compass,
  Send,
  Loader2,
  Lightbulb,
  Scale,
  TrendingUp,
  Layers,
  Star,
  SlidersHorizontal,
  ChevronDown,
  Folder,
  Download,
  Copy,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Navbar } from "@/fe/components/layout/navbar";
import { StarfieldCanvas } from "@/fe/components/cosmic/starfield-canvas";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";
import {
  fetchWithPageCache,
  getCachedValue,
  invalidateCache,
  setCachedValue,
} from "@/fe/lib/page-cache";
import { MOCK_STORIES, PLANETS, StoryPreview } from "@/shared/mock-data";

type ReadingTone = "TLDR" | "ELI5" | "DEEP";

interface ChatQuotaState {
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
  maxChars: number;
  cooldownSec: number;
}

interface TagFriendOption {
  userId: string;
  displayName: string;
  username: string;
  publicId: string;
}

interface BookmarkEntry {
  storyId: string;
  collectionName: string;
  createdAt: string;
}

const DEFAULT_COLLECTION = "Mặc định";
const PRESET_COLLECTIONS = ["Mặc định", "Đọc sau", "Quan trọng"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function HomePage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const { user, planetSlugs, planetWeights, loading: authLoading, applyEngagementUpdate } = useAuth();
  const storiesCacheKey = user ? "stories:list:auth" : "stories:list:guest";
  const [stories, setStories] = useState<StoryPreview[]>(
    () =>
      getCachedValue<StoryPreview[]>("stories:list:auth") ??
      getCachedValue<StoryPreview[]>("stories:list:guest") ??
      MOCK_STORIES
  );
  const [guestQuota, setGuestQuota] = useState<{
    usedToday: number;
    dailyLimit: number;
    remainingToday: number;
    exhausted?: boolean;
  } | null>(() => getCachedValue("guest:quota:meta") ?? null);
  const [selectedPlanet, setSelectedPlanet] = useState<string>(
    () => getCachedValue<string>("home:selectedPlanet") ?? "all"
  );
  const [manualFilter, setManualFilter] = useState<boolean>(
    () => getCachedValue<boolean>("home:manualFilter") ?? false
  );
  const [showCustomTopics, setShowCustomTopics] = useState(false);
  const [activeStoryId, setActiveStoryId] = useState<string>(
    () =>
      getCachedValue<string>("home:activeStoryId") ??
      getCachedValue<StoryPreview[]>("stories:list")?.[0]?.id ??
      MOCK_STORIES[0].id
  );
  const [tone, setTone] = useState<ReadingTone>(
    () => getCachedValue<ReadingTone>("home:tone") ?? "TLDR"
  );
  const [bookmarkItems, setBookmarkItems] = useState<BookmarkEntry[]>(() =>
    user ? getCachedValue<BookmarkEntry[]>(`bookmarks:${user.id}`) ?? [] : []
  );
  const [selectedCollection, setSelectedCollection] = useState<string>("ALL");
  const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);
  const [customCollectionInput, setCustomCollectionInput] = useState("");
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareImageLoading, setShareImageLoading] = useState(true);
  const [shareImageError, setShareImageError] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const inspectorWrapperRef = useRef<HTMLDivElement | null>(null);
  const inspectorScrollRef = useRef<HTMLElement | null>(null);
  const mobileReaderScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [inspectorMaxHeight, setInspectorMaxHeight] = useState<string>("calc(100dvh - 10.5rem)");
  const [mobileReaderOpen, setMobileReaderOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatAnswer, setChatAnswer] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatQuota, setChatQuota] = useState<ChatQuotaState | null>(null);
  const [chatCooldown, setChatCooldown] = useState(0);
  const [chatCached, setChatCached] = useState(false);

  const [tagPanelOpen, setTagPanelOpen] = useState(false);
  const [tagFriends, setTagFriends] = useState<TagFriendOption[]>([]);
  const [tagFriendId, setTagFriendId] = useState("");
  const [tagNote, setTagNote] = useState("");
  const [tagLoading, setTagLoading] = useState(false);
  const [tagFeedback, setTagFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setCachedValue("home:activeStoryId", activeStoryId);
  }, [activeStoryId]);

  useEffect(() => {
    if (!manualFilter && user && planetSlugs.length > 0) {
      setSelectedPlanet("for-you");
    }
    if (user?.preferredTone && !getCachedValue<ReadingTone>("home:tone")) {
      setTone(user.preferredTone);
    }
  }, [user, planetSlugs, manualFilter]);

  useEffect(() => {
    if (!user) {
      setChatQuota(null);
      return;
    }
    const cacheKey = `chat-quota:${user.id}`;
    const cached = getCachedValue<ChatQuotaState>(cacheKey);
    if (cached) {
      setChatQuota(cached);
      return;
    }

    fetchWithPageCache<ChatQuotaState>(cacheKey, async () => {
      const res = await fetch("/api/stories/chat").then((r) => r.json());
      if (res?.success && res.data?.authenticated) {
        return {
          usedToday: res.data.usedToday,
          dailyLimit: res.data.dailyLimit,
          remainingToday: res.data.remainingToday,
          maxChars: res.data.maxChars,
          cooldownSec: res.data.cooldownSec,
        };
      }
      return undefined;
    })
      .then((quota) => {
        if (quota) setChatQuota(quota);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    setChatAnswer(null);
    setChatError(null);
    setChatCached(false);
    setTagFeedback(null);
    setCollectionMenuOpen(false);
    setShareModalOpen(false);
    inspectorScrollRef.current?.scrollTo({ top: 0 });
    mobileReaderScrollRef.current?.scrollTo({ top: 0 });
  }, [activeStoryId]);

  useEffect(() => {
    if (authLoading || !user || !activeStoryId || !UUID_RE.test(activeStoryId)) return;
    const viewKey = `story-viewed:${user.id}:${activeStoryId}`;
    if (getCachedValue<boolean>(viewKey)) return;

    const timer = setTimeout(() => {
      setCachedValue(viewKey, true);
      fetch(`/api/stories/${encodeURIComponent(activeStoryId)}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "VIEW" }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.success) applyEngagementUpdate(res.data);
          invalidateCache("admin-analytics:");
          invalidateCache(`profile-stats:${user.id}`);
        })
        .catch(() => {});
    }, 600);

    return () => clearTimeout(timer);
  }, [authLoading, user, activeStoryId]);

  useEffect(() => {
    if (!mobileReaderOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileReaderOpen]);

  useEffect(() => {
    const updateInspectorHeight = () => {
      const rect = inspectorWrapperRef.current?.getBoundingClientRect();
      if (!rect) return;
      const topOffset = Math.max(80, Math.ceil(rect.top));
      setInspectorMaxHeight(`calc(100dvh - ${topOffset + 20}px)`);
    };

    updateInspectorHeight();
    window.addEventListener("scroll", updateInspectorHeight, { passive: true });
    window.addEventListener("resize", updateInspectorHeight);
    return () => {
      window.removeEventListener("scroll", updateInspectorHeight);
      window.removeEventListener("resize", updateInspectorHeight);
    };
  }, [showCustomTopics, selectedPlanet, bookmarkItems.length]);

  useEffect(() => {
    if (!shareModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShareModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shareModalOpen]);

  useEffect(() => {
    if (!user) {
      setBookmarkItems([]);
      setSelectedCollection("ALL");
      return;
    }
    const cacheKey = `bookmarks:${user.id}`;
    const cached = getCachedValue<BookmarkEntry[]>(cacheKey);
    if (cached) {
      setBookmarkItems(cached);
      return;
    }

    fetchWithPageCache<BookmarkEntry[]>(cacheKey, async () => {
      const res = await fetch("/api/bookmarks").then((r) => r.json());
      return res?.success && Array.isArray(res.data?.items) ? res.data.items : undefined;
    })
      .then((items) => {
        if (items) setBookmarkItems(items);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || !tagPanelOpen) return;
    const cacheKey = `friends:${user.id}`;
    const cached = getCachedValue<{ friends?: TagFriendOption[] }>(cacheKey);
    if (cached && Array.isArray(cached.friends)) {
      setTagFriends(cached.friends);
      if (cached.friends.length > 0 && !tagFriendId) {
        setTagFriendId(cached.friends[0].userId);
      }
      return;
    }

    fetchWithPageCache<{ friends?: TagFriendOption[] }>(cacheKey, async () => {
      const res = await fetch("/api/friends").then((r) => r.json());
      return res?.success && res.data ? res.data : undefined;
    })
      .then((data) => {
        if (data && Array.isArray(data.friends)) {
          setTagFriends(data.friends);
          if (data.friends.length > 0 && !tagFriendId) {
            setTagFriendId(data.friends[0].userId);
          }
        }
      })
      .catch(() => {});
  }, [user, tagPanelOpen, tagFriendId]);

  useEffect(() => {
    if (chatCooldown <= 0) return;
    const timer = setTimeout(() => {
      setChatCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [chatCooldown]);

  useEffect(() => {
    if (authLoading) return;

    const applyLoadedStories = (loaded: StoryPreview[]) => {
      setStories(loaded);
      const storyParam = new URLSearchParams(window.location.search).get("story");
      const matched = storyParam ? loaded.find((s) => s.id === storyParam) : null;
      if (matched) {
        setManualFilter(true);
        setSelectedPlanet("all");
        setActiveStoryId(matched.id);
        if (window.innerWidth < 768) {
          setMobileReaderOpen(true);
        }
      } else {
        setActiveStoryId((prev) =>
          loaded.some((s) => s.id === prev) ? prev : loaded[0].id
        );
      }
    };

    const cachedStories = getCachedValue<StoryPreview[]>(storiesCacheKey);
    if (cachedStories && cachedStories.length > 0) {
      applyLoadedStories(cachedStories);
      return;
    }

    fetchWithPageCache<StoryPreview[]>(storiesCacheKey, async () => {
      const res = await fetch("/api/stories").then((r) => r.json());
      if (res?.meta?.guestQuota) {
        setGuestQuota(res.meta.guestQuota);
        setCachedValue("guest:quota:meta", res.meta.guestQuota);
      }
      return res?.success && Array.isArray(res.data) && res.data.length > 0
        ? res.data
        : undefined;
    })
      .then((loaded) => {
        if (loaded && loaded.length > 0) {
          applyLoadedStories(loaded);
        }
      })
      .catch(() => {});
  }, [authLoading, storiesCacheKey]);

  useEffect(() => {
    if (authLoading || user || !activeStoryId) return;
    const guestStoryKey = `guest-story:${activeStoryId}`;

    const applyGuestDetail = (detail: {
      story: StoryPreview;
      gated: boolean;
      quota: { usedToday: number; dailyLimit: number; remainingToday: number; exhausted?: boolean } | null;
    }) => {
      if (detail.quota) {
        setGuestQuota(detail.quota);
        setCachedValue("guest:quota:meta", detail.quota);
      }
      setStories((prev) => {
        const next = prev.map((s) => (s.id === detail.story.id ? detail.story : s));
        setCachedValue("stories:list:guest", next);
        return next;
      });
    };

    const cachedDetail = getCachedValue<{
      story: StoryPreview;
      gated: boolean;
      quota: { usedToday: number; dailyLimit: number; remainingToday: number; exhausted?: boolean } | null;
    }>(guestStoryKey);

    if (cachedDetail) {
      applyGuestDetail(cachedDetail);
      return;
    }

    fetchWithPageCache(guestStoryKey, async () => {
      const res = await fetch(`/api/stories/${encodeURIComponent(activeStoryId)}`).then((r) =>
        r.json()
      );
      return res?.success && res.data?.story ? res.data : undefined;
    })
      .then((detail) => {
        if (detail) applyGuestDetail(detail);
      })
      .catch(() => {});
  }, [authLoading, user, activeStoryId]);

  const preferredSet = useMemo(() => new Set(planetSlugs), [planetSlugs]);

  const orderedPlanets = useMemo(() => {
    if (preferredSet.size === 0) return PLANETS;
    const mine = PLANETS.filter((p) => preferredSet.has(p.slug)).sort(
      (a, b) => (planetWeights[b.slug] ?? 1.0) - (planetWeights[a.slug] ?? 1.0)
    );
    const others = PLANETS.filter((p) => !preferredSet.has(p.slug));
    return [...mine, ...others];
  }, [preferredSet, planetWeights]);

  const selectTopic = (slug: string) => {
    setManualFilter(true);
    setSelectedPlanet(slug);
    setCachedValue("home:manualFilter", true);
    setCachedValue("home:selectedPlanet", slug);
  };

  const bookmarkMap = useMemo(() => {
    const map = new Map<string, BookmarkEntry>();
    for (const item of bookmarkItems) {
      map.set(item.storyId, item);
    }
    return map;
  }, [bookmarkItems]);

  const availableCollections = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of bookmarkItems) {
      counts.set(item.collectionName, (counts.get(item.collectionName) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [bookmarkItems]);

  const filteredStories = useMemo(() => {
    if (selectedPlanet === "saved") {
      const orderMap = new Map(bookmarkItems.map((item, idx) => [item.storyId, idx]));
      return stories
        .filter((story) => {
          const bm = bookmarkMap.get(story.id);
          if (!bm) return false;
          return selectedCollection === "ALL" || bm.collectionName === selectedCollection;
        })
        .sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
    }

    const base = stories.filter(
      (story) =>
        selectedPlanet === "all" ||
        selectedPlanet === "for-you" ||
        story.planetSlug === selectedPlanet
    );

    if (selectedPlanet === "for-you" && preferredSet.size > 0) {
      const matched = base.filter((s) => preferredSet.has(s.planetSlug));
      if (matched.length > 0) {
        return [...matched].sort(
          (a, b) => (planetWeights[b.planetSlug] ?? 1.0) - (planetWeights[a.planetSlug] ?? 1.0)
        );
      }
      return base;
    }

    return base;
  }, [
    stories,
    selectedPlanet,
    preferredSet,
    planetWeights,
    bookmarkItems,
    bookmarkMap,
    selectedCollection,
  ]);

  const toggleBookmark = async (storyId: string) => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (bookmarkBusy) return;
    setBookmarkBusy(true);
    const existing = bookmarkMap.get(storyId);
    try {
      if (existing) {
        const res = await fetch(`/api/bookmarks?storyId=${encodeURIComponent(storyId)}`, {
          method: "DELETE",
        }).then((r) => r.json());
        if (res?.success) {
          setBookmarkItems((prev) => {
            const next = prev.filter((item) => item.storyId !== storyId);
            setCachedValue(`bookmarks:${user.id}`, next);
            return next;
          });
          setCollectionMenuOpen(false);
        }
      } else {
        const res = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storyId, collectionName: DEFAULT_COLLECTION }),
        }).then((r) => r.json());
        if (res?.success && res.data) {
          applyEngagementUpdate(res.data);
          invalidateCache("admin-analytics:");
          invalidateCache(`profile-stats:${user.id}`);
          const savedEntry: BookmarkEntry = {
            storyId: res.data.storyId,
            collectionName: res.data.collectionName,
            createdAt: res.data.createdAt,
          };
          setBookmarkItems((prev) => {
            const next = [savedEntry, ...prev.filter((item) => item.storyId !== storyId)];
            setCachedValue(`bookmarks:${user.id}`, next);
            return next;
          });
        }
      }
    } finally {
      setBookmarkBusy(false);
    }
  };

  const changeBookmarkCollection = async (storyId: string, rawName: string) => {
    const collectionName = rawName.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!user || !collectionName || bookmarkBusy) return;
    setBookmarkBusy(true);
    try {
      const res = await fetch("/api/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, collectionName }),
      }).then((r) => r.json());
      if (res?.success && res.data) {
        setBookmarkItems((prev) => {
          const next = prev.map((item) =>
            item.storyId === storyId ? { ...item, collectionName: res.data.collectionName } : item
          );
          setCachedValue(`bookmarks:${user.id}`, next);
          return next;
        });
        setCustomCollectionInput("");
        setCollectionMenuOpen(false);
      }
    } finally {
      setBookmarkBusy(false);
    }
  };

  const askStoryAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !user ||
      !activeStory ||
      chatLoading ||
      chatCooldown > 0 ||
      !chatInput.trim() ||
      (chatQuota !== null && chatQuota.remainingToday <= 0)
    ) {
      return;
    }
    setChatLoading(true);
    setChatError(null);
    setChatAnswer(null);
    setChatCached(false);
    try {
      const res = await fetch("/api/stories/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: activeStory.id,
          question: chatInput.trim(),
          locale,
        }),
      }).then((r) => r.json());

      if (res?.success) {
        applyEngagementUpdate(res.data);
        invalidateCache("admin-analytics:");
        invalidateCache(`profile-stats:${user.id}`);
        setChatAnswer(res.data.answer);
        setChatCached(Boolean(res.data?.cached));
        if (typeof res.data?.remainingToday === "number") {
          setChatQuota((prev) => {
            const nextQuota: ChatQuotaState = {
              usedToday: res.data.usedToday ?? prev?.usedToday ?? 0,
              dailyLimit: res.data.dailyLimit ?? prev?.dailyLimit ?? 10,
              remainingToday: res.data.remainingToday,
              maxChars: prev?.maxChars ?? 240,
              cooldownSec: res.data.cooldownSec ?? prev?.cooldownSec ?? 5,
            };
            setCachedValue(`chat-quota:${user.id}`, nextQuota);
            return nextQuota;
          });
        }
        setChatCooldown(res.data?.cooldownSec ?? 5);
        setChatInput("");
      } else {
        setChatError(res?.error || (locale === "VI" ? "Không thể kết nối AI" : "AI request failed"));
        if (typeof res?.data?.remainingToday === "number") {
          setChatQuota((prev) => {
            const nextQuota: ChatQuotaState = {
              usedToday: res.data.usedToday ?? prev?.usedToday ?? 0,
              dailyLimit: res.data.dailyLimit ?? prev?.dailyLimit ?? 10,
              remainingToday: res.data.remainingToday,
              maxChars: prev?.maxChars ?? 240,
              cooldownSec: prev?.cooldownSec ?? 5,
            };
            setCachedValue(`chat-quota:${user.id}`, nextQuota);
            return nextQuota;
          });
        }
        if (typeof res?.data?.retryAfterSec === "number") {
          setChatCooldown(res.data.retryAfterSec);
        }
      }
    } catch {
      setChatError(locale === "VI" ? "Lỗi kết nối máy chủ" : "Server connection error");
    } finally {
      setChatLoading(false);
    }
  };

  const submitTagFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeStory || !tagFriendId || tagLoading) return;
    setTagLoading(true);
    setTagFeedback(null);
    try {
      const res = await fetch("/api/stories/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: activeStory.id,
          friendUserId: tagFriendId,
          note: tagNote.trim(),
        }),
      }).then((r) => r.json());

      if (res?.success) {
        invalidateCache(`tags:${user.id}`);
        setTagNote("");
        setTagFeedback({
          ok: true,
          text:
            locale === "VI"
              ? "Đã tag bạn bè vào bài viết này!"
              : "Tagged your friend in this story!",
        });
      } else {
        setTagFeedback({
          ok: false,
          text: res?.error || (locale === "VI" ? "Không thể tag bạn." : "Failed to tag friend."),
        });
      }
    } catch {
      setTagFeedback({
        ok: false,
        text: locale === "VI" ? "Lỗi kết nối máy chủ." : "Server error.",
      });
    } finally {
      setTagLoading(false);
    }
  };

  const recordShareInteraction = (storyId: string) => {
    if (!user || !UUID_RE.test(storyId)) return;
    const shareKey = `story-shared:${user.id}:${storyId}`;
    if (getCachedValue<boolean>(shareKey)) return;
    setCachedValue(shareKey, true);
    fetch(`/api/stories/${encodeURIComponent(storyId)}/interact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SHARE" }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res?.success) applyEngagementUpdate(res.data);
        invalidateCache("admin-analytics:");
        invalidateCache(`profile-stats:${user.id}`);
      })
      .catch(() => {});
  };

  const activeStory =
    filteredStories.find((s) => s.id === activeStoryId) || filteredStories[0] || null;

  const activeStoryIndex = activeStory
    ? filteredStories.findIndex((s) => s.id === activeStory.id)
    : -1;
  const hasPrevStory = activeStoryIndex > 0;
  const hasNextStory = activeStoryIndex >= 0 && activeStoryIndex < filteredStories.length - 1;

  const goPrevStory = () => {
    if (!hasPrevStory) return;
    setActiveStoryId(filteredStories[activeStoryIndex - 1].id);
  };

  const goNextStory = () => {
    if (!hasNextStory) return;
    setActiveStoryId(filteredStories[activeStoryIndex + 1].id);
  };

  const activePlanetObj = PLANETS.find((p) => p.slug === selectedPlanet);

  return (
    <div className="relative min-h-screen pb-24">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* TOPIC FILTER BAR: MỚI NHẤT / DÀNH CHO BẠN / TÙY CHỈNH */}
        <section aria-label="Topics Filter" className="mb-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                selectTopic("all");
                setShowCustomTopics(false);
              }}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
                selectedPlanet === "all"
                  ? "border-cyan-400 bg-cyan-500 text-slate-950 shadow-sm"
                  : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === "VI" ? "Mới nhất" : "Latest"}</span>
            </button>

            {user && planetSlugs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  selectTopic("for-you");
                  setShowCustomTopics(false);
                }}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
                  selectedPlanet === "for-you"
                    ? "border-cyan-500 bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 shadow-sm"
                    : "border-cyan-500/40 bg-cyan-500/10 text-cyan-700 hover:border-cyan-500 dark:text-cyan-300"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === "VI" ? "Dành cho bạn" : "For You"}</span>
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={() => {
                  selectTopic("saved");
                  setSelectedCollection("ALL");
                  setShowCustomTopics(false);
                }}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
                  selectedPlanet === "saved"
                    ? "border-sky-400 bg-sky-500 text-slate-950 shadow-sm"
                    : "border-slate-300 bg-white/80 text-slate-700 hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === "VI" ? "Đã lưu" : "Saved"}</span>
                {bookmarkItems.length > 0 && (
                  <span className="rounded-full bg-slate-950/15 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/15">
                    {bookmarkItems.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              aria-expanded={showCustomTopics}
              onClick={() => setShowCustomTopics((prev) => !prev)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
                activePlanetObj || showCustomTopics
                  ? "border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                  : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {activePlanetObj
                  ? `${locale === "VI" ? "Tùy chỉnh" : "Topics"} · ${
                      locale === "VI" ? activePlanetObj.nameVi : activePlanetObj.nameEn
                    }`
                  : locale === "VI"
                  ? "Tùy chỉnh"
                  : "Topics"}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showCustomTopics ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>

            {!user && guestQuota && (
              <Link
                href="/login"
                className="ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 font-mono text-[11px] font-semibold text-cyan-700 hover:border-cyan-400 dark:text-cyan-300"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>
                  {locale === "VI"
                    ? `Đọc miễn phí: còn ${guestQuota.remainingToday}/${guestQuota.dailyLimit} bài`
                    : `Free today: ${guestQuota.remainingToday}/${guestQuota.dailyLimit} left`}
                </span>
              </Link>
            )}
          </div>

          {selectedPlanet === "saved" && user && (
            <div className="observatory-panel mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl p-3">
              <button
                type="button"
                onClick={() => setSelectedCollection("ALL")}
                className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCollection === "ALL"
                    ? "border-cyan-400 bg-cyan-500 text-slate-950"
                    : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
                }`}
              >
                <span>{locale === "VI" ? "Tất cả" : "All"}</span>
                <span className="font-mono text-[10px]">({bookmarkItems.length})</span>
              </button>
              {availableCollections.map((col) => (
                <button
                  key={col.name}
                  type="button"
                  onClick={() => setSelectedCollection(col.name)}
                  className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCollection === col.name
                      ? "border-cyan-400 bg-cyan-500 text-slate-950"
                      : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
                  }`}
                >
                  <Folder className="h-3 w-3" aria-hidden="true" />
                  <span>{col.name}</span>
                  <span className="font-mono text-[10px]">({col.count})</span>
                </button>
              ))}
            </div>
          )}

          {showCustomTopics && (
            <div className="observatory-panel mt-2.5 flex flex-wrap gap-2 rounded-2xl p-3">
              {orderedPlanets.map((planet) => {
                const active = selectedPlanet === planet.slug;
                const isPreferred = preferredSet.has(planet.slug);
                return (
                  <button
                    key={planet.slug}
                    type="button"
                    onClick={() => {
                      selectTopic(planet.slug);
                      setShowCustomTopics(false);
                    }}
                    className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "border-cyan-400 bg-cyan-500 text-slate-950 shadow-sm"
                        : isPreferred
                        ? "border-sky-500/40 bg-sky-500/10 text-slate-800 hover:border-sky-400 dark:text-sky-100"
                        : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: planet.colorHex }}
                    />
                    <span>{locale === "VI" ? planet.nameVi : planet.nameEn}</span>
                    {isPreferred && !active && (
                      <Star className="h-3 w-3 fill-sky-400 text-sky-400" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: SPLIT OBSERVATORY (LEFT FEED LIST + RIGHT 360° INSPECTOR) */}
        {activeStory ? (
          <section className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* LEFT 5 COLS: Interactive Story Stream */}
            <div className="space-y-3 md:col-span-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                  <Compass className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                  <span>
                    {selectedPlanet === "saved"
                      ? locale === "VI"
                        ? `Tin đã lưu (${filteredStories.length})`
                        : `Saved Stories (${filteredStories.length})`
                      : locale === "VI"
                      ? `Tin mới nhất (${filteredStories.length})`
                      : `Latest News (${filteredStories.length})`}
                  </span>
                </h2>
                {selectedPlanet !== "all" && (
                  <button
                    type="button"
                    onClick={() => selectTopic("all")}
                    className="font-mono text-xs text-cyan-600 hover:underline dark:text-cyan-400 cursor-pointer"
                  >
                    {locale === "VI" ? "Xem tất cả" : "Show all"}
                  </button>
                )}
              </div>

              {filteredStories.map((story) => {
                const isSelected = story.id === activeStory.id;
                const planetMeta = PLANETS.find((p) => p.slug === story.planetSlug);
                const isInterest = preferredSet.has(story.planetSlug);
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => {
                      setActiveStoryId(story.id);
                      if (window.innerWidth < 768) {
                        setMobileReaderOpen(true);
                      }
                    }}
                    className={`observatory-panel observatory-panel-hover group flex w-full gap-4 rounded-2xl p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-cyan-500 ring-1 ring-cyan-500/40 dark:bg-[#0E1529]/95"
                        : "opacity-90 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={story.coverImageUrl}
                      alt=""
                      className="h-24 w-24 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: planetMeta?.colorHex || "#22D3EE" }}
                            />
                            {planetMeta
                              ? locale === "VI"
                                ? planetMeta.nameVi
                                : planetMeta.nameEn
                              : story.planetSlug}
                          </span>
                          {isInterest && (
                            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-600 dark:text-sky-300">
                              {locale === "VI" ? "Hợp gu" : "For you"}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          {story.heatScore}
                        </span>
                      </div>

                      <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 group-hover:text-cyan-700 dark:text-white dark:group-hover:text-cyan-300">
                        {locale === "VI" ? story.title : story.titleEn}
                      </h3>

                      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500">
                        <span>
                          {story.sourceCount} {t.feed.sources}
                        </span>
                        <span>{story.publishedAtLabel}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* RIGHT 7 COLS: Sticky 360° Story Inspector Panel (Tablet & Desktop) */}
            <div
              ref={inspectorWrapperRef}
              className="hidden md:col-span-7 md:block md:sticky md:top-20 md:self-start"
            >
              <AnimatePresence mode="wait">
                <motion.article
                  ref={inspectorScrollRef}
                  key={activeStory.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  style={{ maxHeight: inspectorMaxHeight }}
                  className="observatory-panel cosmic-scroll overflow-x-hidden rounded-[24px] md:overflow-y-auto md:overscroll-contain"
                >
                  {/* Visual Cover */}
                  <div className="relative aspect-[16/7] w-full overflow-hidden rounded-t-[24px] bg-slate-950">
                    <img
                      src={activeStory.coverImageUrl}
                      alt={locale === "VI" ? activeStory.title : activeStory.titleEn}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#03040A] via-[#03040A]/50 to-transparent" />
                    <div className="absolute bottom-4 left-6 right-6">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-950">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          {activeStory.heatScore}
                        </span>
                        <span className="rounded-full border border-white/20 bg-black/60 px-2.5 py-0.5 font-mono text-[11px] text-cyan-300 backdrop-blur-md">
                          {activeStory.sourceCount} {t.feed.sources}
                        </span>
                      </div>
                      <h2 className="font-display text-xl font-bold leading-snug text-white sm:text-2xl">
                        {locale === "VI" ? activeStory.title : activeStory.titleEn}
                      </h2>
                    </div>
                  </div>

                  {/* Inspector Body */}
                  <div className="p-5 pb-8 sm:p-6 sm:pb-8">
                    {/* Tone Tabs + Action Buttons */}
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div
                        role="tablist"
                        aria-label="AI Reading Tone"
                        className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
                      >
                        {(["TLDR", "ELI5", "DEEP"] as ReadingTone[]).map((item) => (
                          <button
                            key={item}
                            role="tab"
                            type="button"
                            aria-selected={tone === item}
                            onClick={() => {
                              setTone(item);
                              setCachedValue("home:tone", item);
                            }}
                            className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold transition-all cursor-pointer ${
                              tone === item
                                ? "bg-slate-950 text-white dark:bg-cyan-400 dark:text-slate-950"
                                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            }`}
                          >
                            {item === "TLDR"
                              ? "Tóm tắt"
                              : item === "ELI5"
                              ? locale === "VI"
                                ? "Dễ hiểu"
                                : "Simple"
                              : locale === "VI"
                              ? "Phân tích sâu"
                              : "Deep Dive"}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={bookmarkBusy}
                          onClick={() => toggleBookmark(activeStory.id)}
                          aria-label="Bookmark"
                          className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                            bookmarkMap.has(activeStory.id)
                              ? "border-cyan-500 bg-cyan-500/15 text-cyan-500"
                              : "border-slate-300 text-slate-600 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${bookmarkMap.has(activeStory.id) ? "fill-cyan-500" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                        {user && bookmarkMap.has(activeStory.id) && (
                          <button
                            type="button"
                            onClick={() => setCollectionMenuOpen((prev) => !prev)}
                            className="flex h-9 items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 hover:border-cyan-500 dark:text-cyan-300 cursor-pointer"
                          >
                            <Folder className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{bookmarkMap.get(activeStory.id)?.collectionName}</span>
                            <ChevronDown
                              className={`h-3 w-3 transition-transform ${collectionMenuOpen ? "rotate-180" : ""}`}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                        {user ? (
                          <button
                            type="button"
                            onClick={() => {
                              setTagPanelOpen((prev) => !prev);
                              setTagFeedback(null);
                            }}
                            className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                              tagPanelOpen
                                ? "border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                : "border-slate-300 text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-200"
                            }`}
                          >
                            <UserPlus className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                            <span>{locale === "VI" ? "Tag bạn" : "Tag"}</span>
                          </button>
                        ) : (
                          <Link
                            href="/login"
                            className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <UserPlus className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                            <span>{locale === "VI" ? "Tag bạn" : "Tag"}</span>
                          </Link>
                        )}
                        {user ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShareImageLoading(true);
                              setShareImageError(false);
                              setShareCopied(false);
                              setShareModalOpen(true);
                            }}
                            className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                            <span>9:16</span>
                          </button>
                        ) : (
                          <Link
                            href="/login"
                            className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                            <span>9:16</span>
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Inline Collection Switcher Panel */}
                    {user && collectionMenuOpen && bookmarkMap.has(activeStory.id) && (
                      <div className="mb-5 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                        <p className="mb-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                          {locale === "VI" ? "Chọn hoặc tạo bộ sưu tập" : "Assign collection"}
                        </p>
                        <div className="mb-3 flex flex-wrap gap-1.5">
                          {Array.from(
                            new Set([
                              ...PRESET_COLLECTIONS,
                              ...availableCollections.map((c) => c.name),
                            ])
                          ).map((colName) => {
                            const isCurrent =
                              bookmarkMap.get(activeStory.id)?.collectionName === colName;
                            return (
                              <button
                                key={colName}
                                type="button"
                                disabled={bookmarkBusy}
                                onClick={() => changeBookmarkCollection(activeStory.id, colName)}
                                className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                                  isCurrent
                                    ? "border-cyan-400 bg-cyan-500 text-slate-950"
                                    : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
                                }`}
                              >
                                <Folder className="h-3 w-3" aria-hidden="true" />
                                <span>{colName}</span>
                              </button>
                            );
                          })}
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            changeBookmarkCollection(activeStory.id, customCollectionInput);
                          }}
                          className="flex gap-2"
                        >
                          <input
                            type="text"
                            maxLength={40}
                            value={customCollectionInput}
                            onChange={(e) => setCustomCollectionInput(e.target.value)}
                            placeholder={
                              locale === "VI"
                                ? "Tên bộ sưu tập mới (VD: AI 2026)..."
                                : "New collection name..."
                            }
                            className="h-9 flex-1 rounded-full border border-slate-300 bg-white px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                          <button
                            type="submit"
                            disabled={bookmarkBusy || !customCollectionInput.trim()}
                            className="h-9 rounded-full bg-cyan-500 px-4 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                          >
                            {locale === "VI" ? "Lưu" : "Save"}
                          </button>
                        </form>
                      </div>
                    )}

                    {/* Inline Tag Friend Panel */}
                    {user && tagPanelOpen && (
                      <div className="mb-5 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                            {locale === "VI"
                              ? "Kéo bạn bè vào hóng tin này"
                              : "Tag a friend into this story"}
                          </span>
                          <Link
                            href="/friends"
                            className="font-mono text-[11px] text-cyan-600 hover:underline dark:text-cyan-400"
                          >
                            {locale === "VI" ? "Quản lý bạn bè →" : "Manage friends →"}
                          </Link>
                        </div>

                        {tagFriends.length === 0 ? (
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {locale === "VI"
                              ? "Bạn chưa có bạn bè nào. Hãy vào mục Bạn bè để kết nối qua QR hoặc @username trước nhé!"
                              : "You have no friends yet. Visit Friends to connect via QR or @username first!"}
                          </p>
                        ) : (
                          <form onSubmit={submitTagFriend} className="space-y-2.5">
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <select
                                value={tagFriendId}
                                onChange={(e) => setTagFriendId(e.target.value)}
                                className="h-10 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {tagFriends.map((f) => (
                                  <option key={f.userId} value={f.userId}>
                                    {f.displayName} (@{f.username})
                                  </option>
                                ))}
                              </select>
                              <input
                                value={tagNote}
                                onChange={(e) => setTagNote(e.target.value)}
                                maxLength={280}
                                placeholder={
                                  locale === "VI"
                                    ? "Lời nhắn kèm theo (không bắt buộc)..."
                                    : "Optional note for your friend..."
                                }
                                className="h-10 flex-1 rounded-full border border-slate-300 bg-white px-4 text-xs focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                              />
                              <button
                                type="submit"
                                disabled={tagLoading || !tagFriendId}
                                className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-cyan-500 px-4 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
                              >
                                {tagLoading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" />
                                )}
                                <span>{locale === "VI" ? "Gửi tag" : "Send tag"}</span>
                              </button>
                            </div>
                          </form>
                        )}

                        {tagFeedback && (
                          <p
                            className={`mt-2 text-xs font-medium ${
                              tagFeedback.ok
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-violet-600 dark:text-violet-300"
                            }`}
                          >
                            {tagFeedback.text}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Adaptive Tone Content — 3 Distinct Depths */}
                    {tone === "TLDR" && (
                      <div className="space-y-3">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                          {locale === "VI" ? "Điểm tin nhanh trong 10 giây" : "10-Second Key Takeaways"}
                        </p>
                        <ul className="space-y-2.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
                          {(locale === "VI" ? activeStory.tldrVi : activeStory.tldrEn).map(
                            (bullet, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <CheckCircle2
                                  className="mt-1 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400"
                                  aria-hidden="true"
                                />
                                <span>{bullet}</span>
                              </li>
                            )
                          )}
                        </ul>
                        {!user && activeStory.isTruncatedGuest && (
                          <div className="mt-3 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {locale === "VI"
                                ? "Bạn đã dùng hết 3 lượt đọc miễn phí hôm nay cho khách. Đăng nhập để mở khóa toàn bộ tóm tắt TL;DR, giải thích dễ hiểu và phân tích 360°."
                                : "You've reached today's 3-story guest limit. Sign in to unlock full TL;DR, ELI5, and 360° analysis."}
                            </p>
                            <Link
                              href="/login"
                              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                            >
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === "VI" ? "Đăng nhập mở khóa" : "Sign in to unlock"}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        )}
                      </div>
                    )}

                    {tone === "ELI5" &&
                      (!user && activeStory.isTruncatedGuest ? (
                        <div className="rounded-2xl border border-cyan-500/30 bg-slate-100/80 p-5 dark:bg-slate-950/70">
                          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {locale === "VI"
                              ? "Bạn đã dùng hết 3 lượt đọc miễn phí hôm nay cho khách. Đăng nhập để xem phần Giải thích dễ hiểu và tác động thực tế."
                              : "You've reached today's 3-story guest limit. Sign in to unlock the plain explanation and personal impact."}
                          </p>
                          <Link
                            href="/login"
                            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                          >
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{locale === "VI" ? "Đăng nhập mở khóa" : "Sign in to unlock"}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4 text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                            <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === "VI" ? "Giải thích dễ hiểu" : "Plain Explanation"}</span>
                            </p>
                            <p>{locale === "VI" ? activeStory.eli5Vi : activeStory.eli5En}</p>
                          </div>

                          {(activeStory.whyItMattersVi || activeStory.whyItMattersEn) && (
                            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                              <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                {locale === "VI" ? "Ảnh hưởng gì tới bạn?" : "Why It Matters To You"}
                              </p>
                              <p>
                                {locale === "VI"
                                  ? activeStory.whyItMattersVi || activeStory.eli5Vi
                                  : activeStory.whyItMattersEn || activeStory.eli5En}
                              </p>
                            </div>
                          )}
                        </div>
                      ))}

                    {tone === "DEEP" &&
                      (user ? (
                        <div className="space-y-4">
                          {/* Block 1: Facts & Root Cause */}
                          <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
                            <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {locale === "VI"
                                  ? "Bối cảnh & Nguyên nhân chuyên sâu"
                                  : "Context & Root Causes"}
                              </span>
                            </p>
                            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                              {(locale === "VI"
                                ? activeStory.deepDiveVi?.facts || activeStory.tldrVi
                                : activeStory.deepDiveEn?.facts || activeStory.tldrEn
                              ).map((fact, idx) => (
                                <li key={idx}>{fact}</li>
                              ))}
                            </ul>
                          </div>

                          {/* Block 2: Multi-Perspectives */}
                          {((locale === "VI"
                            ? activeStory.deepDiveVi?.perspectives
                            : activeStory.deepDiveEn?.perspectives
                          )?.length ?? 0) > 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                              <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                <Scale className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                                <span>
                                  {locale === "VI" ? "Góc nhìn đa chiều" : "Multiple Perspectives"}
                                </span>
                              </p>
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {(locale === "VI"
                                  ? activeStory.deepDiveVi!.perspectives
                                  : activeStory.deepDiveEn!.perspectives
                                ).map((p, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                                  >
                                    {p}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Block 3: Outlook */}
                          {(locale === "VI"
                            ? activeStory.deepDiveVi?.outlook
                            : activeStory.deepDiveEn?.outlook) && (
                            <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                              <p className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {locale === "VI" ? "Dự báo xu hướng" : "Upcoming Outlook"}
                                </span>
                              </p>
                              <p>
                                {locale === "VI"
                                  ? activeStory.deepDiveVi?.outlook
                                  : activeStory.deepDiveEn?.outlook}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-cyan-500/30 bg-slate-100/80 p-5 dark:bg-slate-950/70">
                          <p className="cosmic-blur-gate text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {locale === "VI"
                              ? "Phân tích đối chiếu sự kiện từ nhiều tờ báo lớn, góc nhìn Cơ hội vs. Thách thức và dự báo xu hướng trong 6 tháng tới..."
                              : "Cross-newsroom fact vs. opinion breakdown, opportunities vs. risks, and 6-month trend outlook..."}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              {t.feed.gatedTitle}
                            </span>
                            <Link
                              href="/login"
                              className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                            >
                              <span>{t.feed.gatedBtn}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      ))}

                    {/* Inline Gemini AI Q&A Box */}
                    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                      {!user ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <Lock className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                            <span>
                              {locale === "VI"
                                ? "Đăng nhập để hỏi Gemini AI về bài viết này (10 lượt/ngày)"
                                : "Sign in to ask Gemini AI about this story (10/day)"}
                            </span>
                          </span>
                          <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                          >
                            <span>{locale === "VI" ? "Đăng nhập" : "Sign in"}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      ) : (
                        <>
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === "VI" ? "Hỏi Gemini AI" : "Ask Gemini AI"}</span>
                            </span>
                            <div className="flex items-center gap-2 font-mono">
                              {chatQuota && (
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                    chatQuota.remainingToday === 0
                                      ? "bg-violet-500/15 text-violet-600 dark:text-violet-300"
                                      : chatQuota.remainingToday <= 2
                                      ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                                      : "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                  }`}
                                >
                                  {locale === "VI"
                                    ? `Còn ${chatQuota.remainingToday}/${chatQuota.dailyLimit} lượt hôm nay`
                                    : `${chatQuota.remainingToday}/${chatQuota.dailyLimit} left today`}
                                </span>
                              )}
                              <span className="text-slate-400">
                                {chatInput.length}/{chatQuota?.maxChars ?? 240}
                              </span>
                            </div>
                          </div>

                          <form onSubmit={askStoryAi} className="flex items-center gap-2">
                            <input
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              maxLength={chatQuota?.maxChars ?? 240}
                              disabled={
                                chatLoading || (chatQuota !== null && chatQuota.remainingToday <= 0)
                              }
                              placeholder={
                                chatQuota !== null && chatQuota.remainingToday <= 0
                                  ? locale === "VI"
                                    ? "Bạn đã hết lượt hỏi AI hôm nay."
                                    : "You have used all AI questions today."
                                  : locale === "VI"
                                  ? "Hỏi Gemini AI thêm về bài viết này..."
                                  : "Ask Gemini AI about this story..."
                              }
                              className="h-10 flex-1 rounded-full border border-slate-300 bg-white px-4 text-xs focus:border-cyan-500 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="submit"
                              disabled={
                                chatLoading ||
                                chatCooldown > 0 ||
                                !chatInput.trim() ||
                                (chatQuota !== null && chatQuota.remainingToday <= 0)
                              }
                              aria-label="Send AI question"
                              className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-cyan-500 px-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
                            >
                              {chatLoading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : chatCooldown > 0 ? (
                                <span className="font-mono">{chatCooldown}s</span>
                              ) : (
                                <Send className="h-4 w-4" />
                              )}
                            </button>
                          </form>
                          {chatAnswer && (
                            <div className="mt-3 space-y-1">
                              {chatCached && (
                                <span className="inline-block rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {locale === "VI"
                                    ? "Từ bộ nhớ đệm · không tốn lượt"
                                    : "Cached answer · 0 quota used"}
                                </span>
                              )}
                              <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                                {chatAnswer}
                              </p>
                            </div>
                          )}
                          {chatError && (
                            <p className="mt-2 text-xs font-medium text-violet-600 dark:text-violet-300">
                              {chatError}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Verified Source Citations */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                          {locale === "VI" ? "Nguồn gốc:" : "Citations:"}
                        </span>
                        {activeStory.sources.map((src) => (
                          <a
                            key={src.name}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                          >
                            <span>{src.name}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                      <span className="font-mono text-xs text-slate-500">
                        {activeStory.publishedAtLabel}
                      </span>
                    </div>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>
          </section>
        ) : (
          <div className="observatory-panel rounded-3xl p-12 text-center">
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {locale === "VI"
                ? "Không tìm thấy bài viết phù hợp."
                : "No matching articles found."}
            </p>
            <button
              type="button"
              onClick={() => {
                selectTopic("all");
                setShowCustomTopics(false);
              }}
              className="mt-4 rounded-full bg-cyan-500 px-5 py-2 text-sm font-bold text-slate-950 cursor-pointer"
            >
              {locale === "VI" ? "Đặt lại bộ lọc" : "Reset filters"}
            </button>
          </div>
        )}
      </main>

      {/* Mobile Slide-up Story Reader Sheet (< 768px) */}
      <AnimatePresence>
        {mobileReaderOpen && activeStory && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileReaderOpen(false)}
              className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={locale === "VI" ? activeStory.title : activeStory.titleEn}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="absolute inset-x-0 bottom-0 flex max-h-[91dvh] flex-col overflow-hidden rounded-t-[26px] border-t border-cyan-500/30 bg-white shadow-2xl dark:bg-[#070B16]"
            >
              {/* Sticky Top Bar: Back to list + Prev / Next Story */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setMobileReaderOpen(false)}
                  className="flex h-8 items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === "VI" ? "Danh sách" : "Feed"}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {activeStoryIndex + 1}/{filteredStories.length}
                  </span>
                  <button
                    type="button"
                    disabled={!hasPrevStory}
                    onClick={goPrevStory}
                    aria-label={locale === "VI" ? "Bài trước" : "Previous story"}
                    className="flex h-8 items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === "VI" ? "Trước" : "Prev"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasNextStory}
                    onClick={goNextStory}
                    aria-label={locale === "VI" ? "Bài tiếp" : "Next story"}
                    className="flex h-8 items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 text-xs font-semibold text-cyan-700 disabled:opacity-40 dark:text-cyan-300 cursor-pointer"
                  >
                    <span>{locale === "VI" ? "Tiếp" : "Next"}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Scrollable Story Content + Horizontal Swipe to Switch Story */}
              <div
                ref={mobileReaderScrollRef}
                onTouchStart={(e) => {
                  const t0 = e.touches[0];
                  if (t0) touchStartRef.current = { x: t0.clientX, y: t0.clientY };
                }}
                onTouchEnd={(e) => {
                  const start = touchStartRef.current;
                  touchStartRef.current = null;
                  const t1 = e.changedTouches[0];
                  if (!start || !t1) return;
                  const dx = t1.clientX - start.x;
                  const dy = t1.clientY - start.y;
                  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
                    if (dx < 0) goNextStory();
                    else goPrevStory();
                  }
                }}
                className="cosmic-scroll flex-1 overflow-y-auto overscroll-contain pb-8"
              >
                {/* Visual Cover */}
                <div className="relative aspect-[16/8] w-full overflow-hidden bg-slate-950">
                  <img
                    src={activeStory.coverImageUrl}
                    alt={locale === "VI" ? activeStory.title : activeStory.titleEn}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#03040A] via-[#03040A]/50 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-950">
                        <Flame className="h-3 w-3" aria-hidden="true" />
                        {activeStory.heatScore}
                      </span>
                      <span className="rounded-full border border-white/20 bg-black/60 px-2 py-0.5 font-mono text-[11px] text-cyan-300 backdrop-blur-md">
                        {activeStory.sourceCount} {t.feed.sources}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold leading-snug text-white">
                      {locale === "VI" ? activeStory.title : activeStory.titleEn}
                    </h2>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 pb-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div
                      role="tablist"
                      aria-label="AI Reading Tone"
                      className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
                    >
                      {(["TLDR", "ELI5", "DEEP"] as ReadingTone[]).map((item) => (
                        <button
                          key={item}
                          role="tab"
                          type="button"
                          aria-selected={tone === item}
                          onClick={() => {
                            setTone(item);
                            setCachedValue("home:tone", item);
                          }}
                          className={`rounded-full px-3 py-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                            tone === item
                              ? "bg-slate-950 text-white dark:bg-cyan-400 dark:text-slate-950"
                              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={bookmarkBusy}
                        onClick={() => toggleBookmark(activeStory.id)}
                        aria-label="Bookmark"
                        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                          bookmarkMap.has(activeStory.id)
                            ? "border-cyan-500 bg-cyan-500/15 text-cyan-500"
                            : "border-slate-300 text-slate-600 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <Bookmark
                          className={`h-4 w-4 ${bookmarkMap.has(activeStory.id) ? "fill-cyan-500" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      {user ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShareImageLoading(true);
                            setShareImageError(false);
                            setShareCopied(false);
                            setShareModalOpen(true);
                          }}
                          className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                          <span>9:16</span>
                        </button>
                      ) : (
                        <Link
                          href="/login"
                          className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                          <span>9:16</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  {tone === "TLDR" && (
                    <div className="space-y-2.5">
                      <ul className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {(locale === "VI" ? activeStory.tldrVi : activeStory.tldrEn).map(
                          (bullet, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400"
                                aria-hidden="true"
                              />
                              <span>{bullet}</span>
                            </li>
                          )
                        )}
                      </ul>
                      {!user && activeStory.isTruncatedGuest && (
                        <Link
                          href="/login"
                          className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950"
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{locale === "VI" ? "Đăng nhập mở khóa" : "Sign in to unlock"}</span>
                        </Link>
                      )}
                    </div>
                  )}

                  {tone === "ELI5" &&
                    (!user && activeStory.isTruncatedGuest ? (
                      <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === "VI" ? "Đăng nhập mở khóa" : "Sign in to unlock"}</span>
                      </Link>
                    ) : (
                      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {locale === "VI" ? activeStory.eli5Vi : activeStory.eli5En}
                      </p>
                    ))}

                  {tone === "DEEP" &&
                    (user ? (
                      <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {(locale === "VI"
                          ? activeStory.deepDiveVi?.facts || activeStory.tldrVi
                          : activeStory.deepDiveEn?.facts || activeStory.tldrEn
                        ).map((fact, idx) => (
                          <li key={idx}>{fact}</li>
                        ))}
                      </ul>
                    ) : (
                      <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.feed.gatedBtn}</span>
                      </Link>
                    ))}

                  {/* Citations */}
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                      {locale === "VI" ? "Nguồn gốc:" : "Citations:"}
                    </span>
                    {activeStory.sources.map((src) => (
                      <a
                        key={src.name}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <span>{src.name}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 9:16 Cosmic Share Card Preview Modal */}
      {shareModalOpen && activeStory && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={locale === "VI" ? "Xem trước thẻ chia sẻ 9:16" : "9:16 Share Card Preview"}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            className="observatory-panel relative flex w-full max-w-md flex-col gap-4 rounded-[28px] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  {locale === "VI" ? "Thẻ chia sẻ 9:16" : "9:16 Cosmic Share Card"}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShareModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-600 hover:border-cyan-400 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative mx-auto flex aspect-[9/16] max-h-[60vh] w-full max-w-[300px] items-center justify-center overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#040711]">
              {shareImageLoading && !shareImageError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-cyan-400">
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                  <span className="font-mono text-[11px]">
                    {locale === "VI" ? "Đang kết xuất PNG..." : "Rendering PNG..."}
                  </span>
                </div>
              )}
              {shareImageError ? (
                <p className="px-4 text-center text-xs text-slate-400">
                  {locale === "VI"
                    ? "Không thể tạo thẻ ảnh lúc này."
                    : "Unable to render share card right now."}
                </p>
              ) : (
                <img
                  src={`/api/stories/${encodeURIComponent(activeStory.id)}/share-card?locale=${locale}`}
                  alt={locale === "VI" ? activeStory.title : activeStory.titleEn}
                  onLoad={() => setShareImageLoading(false)}
                  onError={() => {
                    setShareImageLoading(false);
                    setShareImageError(true);
                  }}
                  className={`h-full w-full object-contain transition-opacity ${
                    shareImageLoading ? "opacity-0" : "opacity-100"
                  }`}
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <a
                href={`/api/stories/${encodeURIComponent(activeStory.id)}/share-card?locale=${locale}`}
                download={`genz-universe-${activeStory.slug}-9x16.png`}
                onClick={() => recordShareInteraction(activeStory.id)}
                className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-cyan-500 px-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === "VI" ? "Tải PNG" : "Download"}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  const link = `${window.location.origin}/?story=${encodeURIComponent(activeStory.id)}`;
                  navigator.clipboard?.writeText(link);
                  setShareCopied(true);
                  setTimeout(() => setShareCopied(false), 1800);
                  recordShareInteraction(activeStory.id);
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                <span>{shareCopied ? (locale === "VI" ? "Đã chép" : "Copied") : "Copy link"}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  recordShareInteraction(activeStory.id);
                  const shareUrl = `${window.location.origin}/?story=${encodeURIComponent(activeStory.id)}`;
                  const title = locale === "VI" ? activeStory.title : activeStory.titleEn;
                  if (navigator.share) {
                    try {
                      await navigator.share({ title, url: shareUrl });
                      return;
                    } catch {
                      // fallback to clipboard
                    }
                  }
                  navigator.clipboard?.writeText(shareUrl);
                  setShareCopied(true);
                  setTimeout(() => setShareCopied(false), 1800);
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 text-xs font-semibold text-indigo-700 hover:border-indigo-400 dark:text-indigo-300 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === "VI" ? "Chia sẻ" : "Share"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
