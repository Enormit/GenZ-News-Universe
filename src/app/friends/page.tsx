"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  QrCode,
  Search,
  UserPlus,
  Check,
  X,
  Copy,
  MessageSquare,
  Flame,
  Users,
  Lock,
  Loader2,
  UserMinus,
  Send,
  Link2,
  ArrowRight,
  Clock,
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

interface FriendItem {
  friendshipId: string;
  userId: string;
  displayName: string;
  username: string;
  publicId: string;
  avatarUrl: string | null;
  online: boolean;
}

interface RequestItem {
  friendshipId: string;
  userId: string;
  displayName: string;
  username: string;
  publicId: string;
  avatarUrl: string | null;
  createdAt: string;
}

interface SearchUserResult {
  id: string;
  publicId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  relation: "NONE" | "FRIEND" | "PENDING_SENT" | "PENDING_RECEIVED";
  friendshipId: string | null;
}

interface TaggedThreadItem {
  id: string;
  storyId: string;
  storyTitle: string;
  storyTitleEn: string;
  fromUserId: string;
  fromUsername: string;
  fromDisplayName: string;
  note: string;
  isRead: boolean;
  createdAt: string;
}

interface FriendsBundle {
  friends: FriendItem[];
  incomingRequests: RequestItem[];
  outgoingRequests: RequestItem[];
}

function formatRelativeTime(iso: string, locale: "VI" | "EN"): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) {
    return locale === "VI" ? `${diffMin} phút trước` : `${diffMin}m ago`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return locale === "VI" ? `${diffHours} giờ trước` : `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return locale === "VI" ? `${diffDays} ngày trước` : `${diffDays}d ago`;
}

export default function FriendsPage() {
  const { locale } = useLocale();
  const { user, loading: authLoading } = useAuth();

  const [qrDataUrl, setQrDataUrl] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [connectTarget, setConnectTarget] = useState<string | null>(null);
  const [copiedMode, setCopiedMode] = useState<"id" | "link" | null>(null);

  const [friends, setFriends] = useState<FriendItem[]>(() =>
    user ? getCachedValue<FriendsBundle>(`friends:${user.id}`)?.friends ?? [] : []
  );
  const [incomingRequests, setIncomingRequests] = useState<RequestItem[]>(() =>
    user ? getCachedValue<FriendsBundle>(`friends:${user.id}`)?.incomingRequests ?? [] : []
  );
  const [outgoingRequests, setOutgoingRequests] = useState<RequestItem[]>(() =>
    user ? getCachedValue<FriendsBundle>(`friends:${user.id}`)?.outgoingRequests ?? [] : []
  );
  const [taggedThreads, setTaggedThreads] = useState<TaggedThreadItem[]>(() =>
    user ? getCachedValue<TaggedThreadItem[]>(`tags:${user.id}`) ?? [] : []
  );
  const [loadingData, setLoadingData] = useState(false);

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUserResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [quickIdentifier, setQuickIdentifier] = useState("");
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadFriendsAndTags = useCallback(
    async (force = false) => {
      if (!user) return;
      const friendsKey = `friends:${user.id}`;
      const tagsKey = `tags:${user.id}`;

      const cachedFriends = !force ? getCachedValue<FriendsBundle>(friendsKey) : undefined;
      const cachedTags = !force ? getCachedValue<TaggedThreadItem[]>(tagsKey) : undefined;

      if (cachedFriends) {
        setFriends(cachedFriends.friends || []);
        setIncomingRequests(cachedFriends.incomingRequests || []);
        setOutgoingRequests(cachedFriends.outgoingRequests || []);
      }
      if (cachedTags) {
        setTaggedThreads(cachedTags);
      }
      if (cachedFriends && cachedTags) {
        return;
      }

      setLoadingData(true);
      try {
        const [friendsData, tagsData] = await Promise.all([
          fetchWithPageCache<FriendsBundle>(
            friendsKey,
            async () => {
              const r = await fetch("/api/friends").then((res) => res.json());
              return r?.success && r.data ? r.data : undefined;
            },
            { force }
          ),
          fetchWithPageCache<TaggedThreadItem[]>(
            tagsKey,
            async () => {
              const r = await fetch("/api/stories/tags").then((res) => res.json());
              return r?.success && Array.isArray(r.data) ? r.data : undefined;
            },
            { force }
          ),
        ]);
        if (friendsData) {
          setFriends(friendsData.friends || []);
          setIncomingRequests(friendsData.incomingRequests || []);
          setOutgoingRequests(friendsData.outgoingRequests || []);
        }
        if (tagsData) {
          setTaggedThreads(tagsData);
        }
      } finally {
        setLoadingData(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (!user) return;
    loadFriendsAndTags(false).catch(() => {});

    const origin = window.location.origin;
    const url = `${origin}/friends?connect=${encodeURIComponent(user.publicId)}`;
    setInviteUrl(url);

    QRCode.toDataURL(url, {
      width: 220,
      margin: 2,
      color: { dark: "#090D16", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => {});

    const connectParam = new URLSearchParams(window.location.search).get("connect");
    if (
      connectParam &&
      connectParam.trim().toLowerCase() !== user.publicId.toLowerCase() &&
      connectParam.trim().toLowerCase() !== user.username.toLowerCase()
    ) {
      setConnectTarget(connectParam.trim());
    }
  }, [user, loadFriendsAndTags]);

  useEffect(() => {
    if (!user) return;
    const trimmed = search.trim();
    if (trimmed.replace(/^@+/, "").length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const searchKey = `user-search:${user.id}:${trimmed.toLowerCase()}`;
    const cachedSearch = getCachedValue<SearchUserResult[]>(searchKey);
    if (cachedSearch) {
      setSearchResults(cachedSearch);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await fetchWithPageCache<SearchUserResult[]>(searchKey, async () => {
          const res = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`).then(
            (r) => r.json()
          );
          return res?.success && Array.isArray(res.data) ? res.data : undefined;
        });
        if (results) {
          setSearchResults(results);
        }
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search, user]);

  const copyText = (text: string, mode: "id" | "link") => {
    navigator.clipboard?.writeText(text);
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 1800);
  };

  const sendFriendRequest = async (payload: { targetUserId?: string; identifier?: string }) => {
    const busyKey = payload.targetUserId || payload.identifier || "quick";
    setActionBusy(busyKey);
    setFeedback(null);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

      if (res?.success) {
        const accepted = res.data?.status === "ACCEPTED";
        setFeedback({
          ok: true,
          text: accepted
            ? locale === "VI"
              ? "Đã tự động chấp nhận kết bạn hai chiều!"
              : "Mutual friend request accepted!"
            : locale === "VI"
            ? "Đã gửi lời mời kết bạn!"
            : "Friend request sent!",
        });
        setQuickIdentifier("");
        if (payload.identifier && payload.identifier === connectTarget) {
          setConnectTarget(null);
        }
        if (user) invalidateCache(`user-search:${user.id}:`);
        await loadFriendsAndTags(true);
        if (search.trim().replace(/^@+/, "").length >= 2 && user) {
          const trimmed = search.trim();
          const sResults = await fetchWithPageCache<SearchUserResult[]>(
            `user-search:${user.id}:${trimmed.toLowerCase()}`,
            async () => {
              const sRes = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`).then(
                (r) => r.json()
              );
              return sRes?.success && Array.isArray(sRes.data) ? sRes.data : undefined;
            },
            { force: true }
          );
          if (sResults) setSearchResults(sResults);
        }
      } else {
        setFeedback({
          ok: false,
          text: res?.error || (locale === "VI" ? "Không thể gửi lời mời." : "Request failed."),
        });
      }
    } finally {
      setActionBusy(null);
    }
  };

  const respondRequest = async (friendshipId: string, action: "ACCEPT" | "REJECT") => {
    setActionBusy(friendshipId);
    setFeedback(null);
    try {
      const res = await fetch("/api/friends", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendshipId, action }),
      }).then((r) => r.json());

      if (res?.success) {
        setFeedback({
          ok: true,
          text:
            action === "ACCEPT"
              ? locale === "VI"
                ? "Đã trở thành bạn bè!"
                : "Friend request accepted!"
              : locale === "VI"
              ? "Đã từ chối lời mời."
              : "Friend request declined.",
        });
        if (user) invalidateCache(`user-search:${user.id}:`);
        await loadFriendsAndTags(true);
      } else {
        setFeedback({ ok: false, text: res?.error || "Action failed" });
      }
    } finally {
      setActionBusy(null);
    }
  };

  const removeFriendship = async (friendshipId: string) => {
    setActionBusy(friendshipId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/friends?friendshipId=${encodeURIComponent(friendshipId)}`, {
        method: "DELETE",
      }).then((r) => r.json());

      if (res?.success) {
        if (user) invalidateCache(`user-search:${user.id}:`);
        await loadFriendsAndTags(true);
      } else {
        setFeedback({ ok: false, text: res?.error || "Failed to remove" });
      }
    } finally {
      setActionBusy(null);
    }
  };

  const markTagRead = async (tagId: string) => {
    setTaggedThreads((prev) => {
      const next = prev.map((t) => (t.id === tagId ? { ...t, isRead: true } : t));
      if (user) setCachedValue(`tags:${user.id}`, next);
      return next;
    });
    fetch("/api/stories/tags", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagId }),
    }).catch(() => {});
  };

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {authLoading ? (
          <div className="observatory-panel flex items-center justify-center rounded-3xl p-12">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-500" />
          </div>
        ) : !user ? (
          <div className="observatory-panel mx-auto max-w-lg rounded-[28px] p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-500">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              {locale === "VI" ? "Đăng nhập để kết nối bạn bè" : "Sign in to connect with friends"}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {locale === "VI"
                ? "Tạo mã QR cá nhân, tìm kiếm theo @username hoặc ZP-ID và tag bạn bè vào tin nóng."
                : "Get your personal QR code, search by @username or ZP-ID, and tag friends in breaking stories."}
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-cyan-500 px-6 text-sm font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              <span>{locale === "VI" ? "Đăng nhập ngay" : "Sign in"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
                  {locale === "VI" ? "Bạn bè & Thảo luận" : "Friends & Tagged Stories"}
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {locale === "VI"
                    ? "Kết nối qua mã QR, @username hoặc UserID để tag nhau vào các bài viết nóng."
                    : "Connect via QR code, @username, or UserID to tag friends in breaking stories."}
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    locale === "VI" ? "Tìm @username hoặc ZP-..." : "Search @username or ZP-..."
                  }
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            {connectTarget && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/40 bg-cyan-500/10 p-4">
                <div className="flex items-center gap-3">
                  <QrCode className="h-5 w-5 text-cyan-500" />
                  <p className="text-sm font-medium text-slate-900 dark:text-cyan-100">
                    {locale === "VI"
                      ? `Bạn vừa mở link kết bạn QR của ${connectTarget}.`
                      : `You opened a QR friend invite for ${connectTarget}.`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actionBusy === connectTarget}
                    onClick={() => sendFriendRequest({ identifier: connectTarget })}
                    className="flex h-9 items-center gap-1.5 rounded-full bg-cyan-500 px-4 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{locale === "VI" ? "Gửi lời mời kết bạn" : "Send Friend Request"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnectTarget(null)}
                    aria-label="Dismiss"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 text-slate-500 dark:border-slate-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`mb-6 rounded-2xl border px-4 py-3 text-sm font-medium ${
                  feedback.ok
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 4 Cols: Personal QR Card + Quick Add by ID */}
              <div className="space-y-6 lg:col-span-4">
                <section className="observatory-panel flex flex-col items-center rounded-[28px] p-6 text-center">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{user.publicId}</span>
                  </div>

                  <div className="my-3 overflow-hidden rounded-2xl border-4 border-white bg-white p-2 shadow-lg">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt="Personal Friend QR Code" className="h-48 w-48" />
                    ) : (
                      <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-500">
                        Generating QR...
                      </div>
                    )}
                  </div>

                  <p className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    {user.displayName}
                  </p>
                  <p className="font-mono text-xs text-cyan-600 dark:text-cyan-400">
                    @{user.username}
                  </p>

                  <div className="mt-5 flex w-full flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(`@${user.username} (${user.publicId})`, "id")}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 text-xs font-bold text-slate-950 hover:brightness-110 cursor-pointer"
                    >
                      {copiedMode === "id" ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      <span>
                        {copiedMode === "id"
                          ? locale === "VI"
                            ? "Đã sao chép ID!"
                            : "Copied!"
                          : locale === "VI"
                          ? "Sao chép @username & ID"
                          : "Copy @username & ID"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => copyText(inviteUrl, "link")}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-slate-300 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {copiedMode === "link" ? (
                        <Check className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Link2 className="h-4 w-4 text-cyan-500" />
                      )}
                      <span>
                        {copiedMode === "link"
                          ? locale === "VI"
                            ? "Đã sao chép link QR!"
                            : "QR link copied!"
                          : locale === "VI"
                          ? "Sao chép link kết bạn QR"
                          : "Copy QR invite link"}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Quick Add by @username or ZP-ID */}
                <section className="observatory-panel rounded-[24px] p-5">
                  <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                    <UserPlus className="h-4 w-4 text-cyan-500" />
                    <span>
                      {locale === "VI" ? "Kết bạn nhanh theo ID" : "Quick Add by @username / ID"}
                    </span>
                  </h2>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!quickIdentifier.trim()) return;
                      sendFriendRequest({ identifier: quickIdentifier.trim() });
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={quickIdentifier}
                      onChange={(e) => setQuickIdentifier(e.target.value)}
                      placeholder="@username hoặc ZP-123456"
                      className="h-10 flex-1 rounded-full border border-slate-300 bg-white px-4 text-xs focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      disabled={!quickIdentifier.trim() || actionBusy !== null}
                      aria-label="Send friend request"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </section>
              </div>

              {/* Right 8 Cols: Search Results, Requests, Tagged Threads & Friends */}
              <div className="space-y-6 lg:col-span-8">
                {/* Search Results from DB */}
                {search.trim().replace(/^@+/, "").length >= 2 && (
                  <section className="observatory-panel rounded-[24px] p-6">
                    <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                      <Search className="h-4 w-4 text-cyan-500" />
                      <span>
                        {locale === "VI" ? "Kết quả tìm kiếm người dùng" : "User Search Results"}
                      </span>
                    </h2>
                    {searching ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{locale === "VI" ? "Đang tìm..." : "Searching..."}</span>
                      </div>
                    ) : searchResults.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {locale === "VI"
                          ? "Không tìm thấy tài khoản nào khớp."
                          : "No matching accounts found."}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {searchResults.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                {item.displayName}
                              </p>
                              <p className="font-mono text-xs text-slate-500">
                                @{item.username} · {item.publicId}
                              </p>
                            </div>

                            {item.relation === "FRIEND" ? (
                              <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                {locale === "VI" ? "Bạn bè" : "Friends"}
                              </span>
                            ) : item.relation === "PENDING_SENT" ? (
                              <span className="rounded-full bg-sky-500/15 px-3 py-1 font-mono text-xs font-semibold text-sky-600 dark:text-sky-300">
                                {locale === "VI" ? "Đã gửi lời mời" : "Request sent"}
                              </span>
                            ) : item.relation === "PENDING_RECEIVED" && item.friendshipId ? (
                              <button
                                type="button"
                                disabled={actionBusy === item.friendshipId}
                                onClick={() => respondRequest(item.friendshipId!, "ACCEPT")}
                                className="flex h-9 items-center gap-1 rounded-full bg-cyan-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{locale === "VI" ? "Chấp nhận" : "Accept"}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={actionBusy === item.id}
                                onClick={() => sendFriendRequest({ targetUserId: item.id })}
                                className="flex h-9 items-center gap-1.5 rounded-full bg-cyan-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                <span>{locale === "VI" ? "Kết bạn" : "Add Friend"}</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Pending Incoming Friend Requests */}
                {incomingRequests.length > 0 && (
                  <section className="observatory-panel rounded-[24px] p-6">
                    <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                      <UserPlus className="h-4 w-4 text-cyan-500" />
                      <span>
                        {locale === "VI"
                          ? `Lời mời kết bạn (${incomingRequests.length})`
                          : `Friend Requests (${incomingRequests.length})`}
                      </span>
                    </h2>
                    <div className="space-y-3">
                      {incomingRequests.map((req) => (
                        <div
                          key={req.friendshipId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {req.displayName}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              @{req.username} · {req.publicId}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={actionBusy === req.friendshipId}
                              onClick={() => respondRequest(req.friendshipId, "ACCEPT")}
                              className="flex h-9 items-center gap-1 rounded-full bg-cyan-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>{locale === "VI" ? "Chấp nhận" : "Accept"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy === req.friendshipId}
                              onClick={() => respondRequest(req.friendshipId, "REJECT")}
                              aria-label="Decline"
                              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 text-slate-500 hover:border-violet-500 hover:text-violet-500 dark:border-slate-700 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Outgoing Requests */}
                {outgoingRequests.length > 0 && (
                  <section className="observatory-panel rounded-[24px] p-6">
                    <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                      <Clock className="h-4 w-4 text-slate-400" />
                      <span>
                        {locale === "VI"
                          ? `Lời mời đã gửi (${outgoingRequests.length})`
                          : `Sent Requests (${outgoingRequests.length})`}
                      </span>
                    </h2>
                    <div className="space-y-2.5">
                      {outgoingRequests.map((req) => (
                        <div
                          key={req.friendshipId}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/60 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {req.displayName}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              @{req.username} · {req.publicId}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusy === req.friendshipId}
                            onClick={() => removeFriendship(req.friendshipId)}
                            className="rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 hover:border-violet-500 hover:text-violet-500 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            {locale === "VI" ? "Thu hồi" : "Cancel"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Tagged News Private Threads */}
                <section className="observatory-panel rounded-[24px] p-6">
                  <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                    <MessageSquare className="h-4 w-4 text-cyan-500" />
                    <span>
                      {locale === "VI" ? "Tin bạn bè vừa tag bạn" : "Stories Friends Tagged You In"}
                    </span>
                  </h2>
                  {loadingData ? (
                    <p className="text-xs text-slate-500">
                      {locale === "VI" ? "Đang tải..." : "Loading..."}
                    </p>
                  ) : taggedThreads.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {locale === "VI"
                        ? "Chưa có bài viết nào được bạn bè tag cho bạn. Hãy chọn 'Tag bạn' trên trang chủ để kéo bạn bè vào đọc cùng!"
                        : "No tagged stories yet. Click 'Tag' on any story on the home feed to share with friends."}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {taggedThreads.map((item) => (
                        <Link
                          key={item.id}
                          href={`/?story=${encodeURIComponent(item.storyId)}`}
                          onClick={() => {
                            if (!item.isRead) markTagRead(item.id);
                          }}
                          className={`block rounded-2xl border p-4 transition-colors hover:border-cyan-500 ${
                            item.isRead
                              ? "border-slate-200 bg-white/60 dark:border-slate-800 dark:bg-slate-950/60"
                              : "border-cyan-500/40 bg-cyan-500/5"
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                              @{item.fromUsername} ({item.fromDisplayName})
                            </span>
                            <span className="font-mono text-slate-500">
                              {formatRelativeTime(item.createdAt, locale)}
                            </span>
                          </div>
                          <p className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                            <Flame className="h-3.5 w-3.5 shrink-0 text-cyan-500" />
                            <span>{locale === "VI" ? item.storyTitle : item.storyTitleEn}</span>
                          </p>
                          {item.note && (
                            <p className="mt-2 rounded-xl bg-slate-100 px-3.5 py-2 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                              &ldquo;{item.note}&rdquo;
                            </p>
                          )}
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Friends List */}
                <section className="observatory-panel rounded-[24px] p-6">
                  <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                    <Users className="h-4 w-4 text-emerald-500" />
                    <span>
                      {locale === "VI"
                        ? `Danh sách bạn bè (${friends.length})`
                        : `Friends (${friends.length})`}
                    </span>
                  </h2>
                  {friends.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {locale === "VI"
                        ? "Bạn chưa có bạn bè nào. Hãy tìm @username hoặc chia sẻ mã QR bên cạnh!"
                        : "No friends yet. Search by @username or share your QR code!"}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {friends.map((f) => (
                        <div
                          key={f.friendshipId}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 to-cyan-400 font-display text-sm font-bold text-slate-950">
                              {f.displayName.slice(0, 1)}
                              {f.online && (
                                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {f.displayName}
                              </p>
                              <p className="truncate font-mono text-[11px] text-slate-500">
                                @{f.username} · {f.publicId}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusy === f.friendshipId}
                            onClick={() => removeFriendship(f.friendshipId)}
                            title={locale === "VI" ? "Hủy kết bạn" : "Unfriend"}
                            aria-label="Unfriend"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-400 hover:border-violet-500 hover:text-violet-500 dark:border-slate-700 cursor-pointer"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
