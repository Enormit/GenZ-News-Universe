"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Newspaper,
  Database,
  Sparkles,
  RefreshCw,
  KeyRound,
  Plus,
  CheckCircle2,
  AlertCircle,
  Shield,
  Zap,
  Lock,
  Trash2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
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

interface SourceRow {
  id: string;
  name: string;
  url: string;
  planetSlug: string;
  active: boolean;
  lastStatus: string;
  articleCount: number;
}

interface AiKeyStatus {
  configured: boolean;
  source: "admin_encrypted" | "env" | "none";
  maskedKey: string | null;
  aiCallsToday: number;
  lastSyncedAt: string | null;
  storiesCount: number;
}

const CHART_DATA = [
  { day: "T2", reads: 1240 },
  { day: "T3", reads: 1680 },
  { day: "T4", reads: 1510 },
  { day: "T5", reads: 2190 },
  { day: "T6", reads: 2640 },
  { day: "T7", reads: 3120 },
  { day: "CN", reads: 2890 },
];

export default function AdminPage() {
  const { locale } = useLocale();
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const [sources, setSources] = useState<SourceRow[]>(() =>
    user?.role === "ADMIN"
      ? getCachedValue<SourceRow[]>(`admin-sources:${user.id}`) ?? []
      : []
  );
  const [keyStatus, setKeyStatus] = useState<AiKeyStatus | null>(() =>
    user?.role === "ADMIN"
      ? getCachedValue<AiKeyStatus>(`admin-key:${user.id}`) ?? null
      : null
  );
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceUrl, setNewSourceUrl] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [keyMessage, setKeyMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [reclassifying, setReclassifying] = useState(false);
  const [testingKey, setTestingKey] = useState(false);

  const loadAdminData = async (force = false) => {
    if (!user || user.role !== "ADMIN") return;
    const keyCacheKey = `admin-key:${user.id}`;
    const srcCacheKey = `admin-sources:${user.id}`;

    const cachedKey = !force ? getCachedValue<AiKeyStatus>(keyCacheKey) : undefined;
    const cachedSrc = !force ? getCachedValue<SourceRow[]>(srcCacheKey) : undefined;

    if (cachedKey) setKeyStatus(cachedKey);
    if (cachedSrc) setSources(cachedSrc);
    if (cachedKey && cachedSrc) return;

    const [keyData, srcData] = await Promise.all([
      fetchWithPageCache<AiKeyStatus>(
        keyCacheKey,
        async () => {
          const r = await fetch("/api/admin/ai-key").then((res) => res.json());
          return r?.success ? r.data : undefined;
        },
        { force }
      ),
      fetchWithPageCache<SourceRow[]>(
        srcCacheKey,
        async () => {
          const r = await fetch("/api/admin/sources").then((res) => res.json());
          return r?.success ? r.data : undefined;
        },
        { force }
      ),
    ]);
    if (keyData) setKeyStatus(keyData);
    if (srcData) setSources(srcData);
  };

  useEffect(() => {
    if (user?.role === "ADMIN") {
      loadAdminData(false).catch(() => {});
    }
  }, [user]);

  const loginAsDemoAdmin = async () => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demo: "admin" }),
    }).then((r) => r.json());
    if (res?.success) {
      await refreshAuth();
    }
  };

  const toggleSource = async (id: string) => {
    const res = await fetch("/api/admin/sources", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).then((r) => r.json());
    if (res?.success) {
      setSources(res.data);
      if (user) setCachedValue(`admin-sources:${user.id}`, res.data);
    }
  };

  const addSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceUrl.trim()) return;
    const res = await fetch("/api/admin/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newSourceName.trim(), url: newSourceUrl.trim() }),
    }).then((r) => r.json());
    if (res?.success) {
      setSources((prev) => {
        const next = [res.data, ...prev];
        if (user) setCachedValue(`admin-sources:${user.id}`, next);
        return next;
      });
      setNewSourceName("");
      setNewSourceUrl("");
    }
  };

  const deleteSourceHandler = async (id: string, name: string) => {
    const confirmed = window.confirm(
      locale === "VI"
        ? `Bạn có chắc muốn xóa nguồn "${name}" không?`
        : `Delete RSS source "${name}"?`
    );
    if (!confirmed) return;
    setSyncMessage(null);
    const res = await fetch(`/api/admin/sources?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).then((r) => r.json());
    if (res?.success && Array.isArray(res.data)) {
      setSources(res.data);
      if (user) setCachedValue(`admin-sources:${user.id}`, res.data);
      setSyncMessage(
        locale === "VI" ? `Đã xóa nguồn "${name}".` : `Deleted source "${name}".`
      );
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/crawler/sync", { method: "POST" }).then((r) => r.json());
      if (res?.success) {
        invalidateCache("stories:list:");
        setSources(res.data.sources);
        setSyncMessage(
          locale === "VI"
            ? `Đã quét ${res.data.sourcesScanned} nguồn · Thêm ${res.data.newStoriesAdded} bài mới (${res.data.aiSummarizedCount} bài tóm tắt bằng Gemini).`
            : `Scanned ${res.data.sourcesScanned} sources · Added ${res.data.newStoriesAdded} stories (${res.data.aiSummarizedCount} summarized by Gemini).`
        );
        await loadAdminData(true);
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleReclassify = async () => {
    setReclassifying(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/admin/reclassify", { method: "POST" }).then((r) => r.json());
      if (res?.success) {
        invalidateCache("stories:list:");
        setSyncMessage(
          locale === "VI"
            ? `Đã kiểm tra ${res.data.totalChecked} tin · Cập nhật lại chủ đề cho ${res.data.updatedCount} tin.`
            : `Checked ${res.data.totalChecked} stories · Reclassified ${res.data.updatedCount} stories.`
        );
        await loadAdminData(true);
      } else {
        setSyncMessage(res?.error || (locale === "VI" ? "Phân loại lại thất bại." : "Reclassification failed."));
      }
    } finally {
      setReclassifying(false);
    }
  };

  const updateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geminiKeyInput.trim()) return;
    setKeyMessage(null);
    const res = await fetch("/api/admin/ai-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: geminiKeyInput.trim(), testFirst: true }),
    }).then((r) => r.json());

    if (res?.success) {
      setGeminiKeyInput("");
      setKeyMessage({
        ok: true,
        text: locale === "VI" ? "Key hợp lệ! Đã mã hóa AES-256 và lưu." : "Key verified & AES-256 encrypted!",
      });
      await loadAdminData(true);
    } else {
      setKeyMessage({ ok: false, text: res?.error || "Failed to save key" });
    }
  };

  const testCurrentKey = async () => {
    setTestingKey(true);
    setKeyMessage(null);
    try {
      const res = await fetch("/api/admin/ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      }).then((r) => r.json());

      if (res?.success) {
        setKeyMessage({
          ok: true,
          text: `Gemini ${res.data.model} OK (${res.data.latencyMs}ms)`,
        });
        await loadAdminData(true);
      } else {
        setKeyMessage({ ok: false, text: res?.data?.message || res?.error || "Connection failed" });
      }
    } finally {
      setTestingKey(false);
    }
  };

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {!authLoading && user?.role !== "ADMIN" ? (
          <div className="observatory-panel mx-auto max-w-lg rounded-[28px] p-10 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-cyan-500" />
            <h1 className="font-display text-2xl font-bold">
              {locale === "VI" ? "Khu vực dành riêng cho Admin" : "Admin Access Required"}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {locale === "VI"
                ? "Route này được bảo vệ bởi phân quyền RBAC (role === 'ADMIN')."
                : "This route is protected by RBAC (role === 'ADMIN')."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={loginAsDemoAdmin}
                className="h-11 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 px-6 text-sm font-bold text-slate-950 cursor-pointer"
              >
                {locale === "VI" ? "Đăng nhập Demo Admin" : "Sign in as Demo Admin"}
              </button>
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-full border border-slate-300 px-5 text-sm font-semibold dark:border-slate-700"
              >
                {locale === "VI" ? "Trang Đăng nhập" : "Login Page"}
              </Link>
            </div>
          </div>
        ) : (
        <>
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-bold uppercase text-cyan-600 dark:text-cyan-300">
              <Shield className="h-3.5 w-3.5" />
              ADMIN RBAC
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold text-slate-950 dark:text-white">
              {locale === "VI" ? "Thống kê & Quản trị Hệ thống" : "Admin Analytics & Control"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={reclassifying || syncing}
              onClick={handleReclassify}
              className="flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white/80 px-4 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60 dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/10 cursor-pointer"
            >
              <Sparkles className={`h-4 w-4 text-cyan-500 ${reclassifying ? "animate-pulse" : ""}`} />
              <span>
                {reclassifying
                  ? locale === "VI"
                    ? "Đang phân loại lại..."
                    : "Reclassifying..."
                  : locale === "VI"
                  ? "Phân loại lại chủ đề AI"
                  : "Reclassify Topics (AI)"}
              </span>
            </button>

            <button
              type="button"
              disabled={syncing || reclassifying}
              onClick={handleSync}
              className="flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 px-5 text-sm font-bold text-slate-950 hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              <span>
                {syncing
                  ? locale === "VI"
                    ? "Đang cào RSS & gọi Gemini..."
                    : "Syncing RSS & Gemini..."
                  : locale === "VI"
                  ? "Chạy cào tin ngay"
                  : "Manual Sync Now"}
              </span>
            </button>
          </div>
        </div>

        {syncMessage && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{syncMessage}</span>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Users,
              label: locale === "VI" ? "Trạng thái Gemini Key" : "Gemini Key Status",
              value: keyStatus?.configured ? "ACTIVE" : "NOT SET",
              sub: keyStatus?.source === "admin_encrypted" ? "AES-256 Encrypted" : keyStatus?.source === "env" ? "From .env.local" : "Chưa cấu hình",
              accent: keyStatus?.configured ? "text-emerald-500" : "text-indigo-500",
            },
            {
              icon: Newspaper,
              label: locale === "VI" ? "Tổng cụm tin hiện có" : "Total Story Clusters",
              value: String(keyStatus?.storiesCount ?? 3),
              sub: `${sources.filter((s) => s.active).length} nguồn RSS đang bật`,
              accent: "text-sky-500",
            },
            {
              icon: Sparkles,
              label: "Gemini Calls Today",
              value: `${keyStatus?.aiCallsToday ?? 0} / 1,500`,
              sub: "Free Tier ($0.00)",
              accent: "text-cyan-500",
            },
            {
              icon: Database,
              label: "Storage Tiering",
              value: "HOT + WARM",
              sub: "Auto-prune >14d · R2 >60d",
              accent: "text-violet-500",
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="observatory-panel rounded-[22px] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </span>
                  <Icon className={`h-4 w-4 ${kpi.accent}`} />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-slate-950 dark:text-white">
                  {kpi.value}
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-500">{kpi.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Analytics Chart + Real Admin Gemini Key */}
        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="observatory-panel rounded-[24px] p-6 lg:col-span-8">
            <h2 className="mb-4 font-display text-base font-bold">
              {locale === "VI" ? "Lượt đọc tin trong 7 ngày qua" : "Article Reads (Last 7 Days)"}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={CHART_DATA}>
                  <defs>
                    <linearGradient id="readGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} />
                  <YAxis stroke="#94A3B8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#080C18",
                      borderColor: "#334155",
                      borderRadius: 12,
                      color: "#F8FAFC",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="reads"
                    stroke="#22D3EE"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#readGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Real Server-side Gemini API Key Panel */}
          <section className="observatory-panel flex flex-col justify-between rounded-[24px] p-6 lg:col-span-4">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-cyan-500" />
                  <h2 className="font-display text-base font-bold">Gemini API Key</h2>
                </div>
                <button
                  type="button"
                  disabled={testingKey || !keyStatus?.configured}
                  onClick={testCurrentKey}
                  className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-500 hover:bg-cyan-500/10 disabled:opacity-40 cursor-pointer"
                >
                  <Zap className="h-3 w-3" />
                  <span>{testingKey ? "Testing..." : "Test Key"}</span>
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-100/70 px-3.5 py-2.5 font-mono text-xs dark:border-slate-800 dark:bg-slate-950">
                {keyStatus?.configured ? (
                  <span className="text-emerald-500">Active: {keyStatus.maskedKey}</span>
                ) : (
                  <span className="text-indigo-400">Chưa có key (.env.local trống)</span>
                )}
              </div>

              <form onSubmit={updateKey} className="mt-4 space-y-3">
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="Dán GEMINI_API_KEY thật (AIzaSy...)"
                  className="h-10 w-full rounded-full border border-slate-300 bg-white px-4 font-mono text-xs focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="h-10 w-full rounded-full bg-cyan-500 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                >
                  {locale === "VI" ? "Kiểm tra, Mã hóa & Lưu Key" : "Verify, Encrypt & Save Key"}
                </button>
              </form>

              {keyMessage && (
                <p
                  className={`mt-3 flex items-start gap-1.5 text-xs font-medium ${
                    keyMessage.ok ? "text-emerald-500" : "text-violet-500"
                  }`}
                >
                  {keyMessage.ok ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{keyMessage.text}</span>
                </p>
              )}
            </div>

            <div className="mt-6 border-t border-slate-200 pt-4 font-mono text-[11px] text-slate-500 dark:border-slate-800">
              AES-256-GCM encrypted · Server-only
            </div>
          </section>
        </div>

        {/* RSS Sources CRUD Table */}
        <section className="observatory-panel rounded-[24px] p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-base font-bold">
              {locale === "VI" ? "Quản lý Nguồn tin RSS / API" : "RSS / API Sources Management"}
            </h2>
            <form onSubmit={addSource} className="flex flex-wrap items-center gap-2">
              <input
                value={newSourceName}
                onChange={(e) => setNewSourceName(e.target.value)}
                placeholder={locale === "VI" ? "Tên nguồn (VD: CafeF)" : "Source name"}
                className="h-9 rounded-full border border-slate-300 bg-white px-3.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="https://.../rss"
                className="h-9 rounded-full border border-slate-300 bg-white px-3.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="flex h-9 items-center gap-1 rounded-full bg-slate-950 px-4 text-xs font-bold text-white dark:bg-white dark:text-slate-950 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{locale === "VI" ? "Thêm" : "Add"}</span>
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 font-mono text-xs uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Source</th>
                  <th className="py-3 pr-4">Feed URL</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Synced</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {sources.map((src) => (
                  <tr key={src.id}>
                    <td className="py-3 pr-4 font-semibold">{src.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500">{src.url}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                          src.lastStatus === "ERROR"
                            ? "bg-violet-500/15 text-violet-400"
                            : "bg-emerald-500/15 text-emerald-500"
                        }`}
                      >
                        {src.lastStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">{src.articleCount}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSource(src.id)}
                          className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold cursor-pointer ${
                            src.active
                              ? "bg-cyan-500/15 text-cyan-500"
                              : "bg-slate-200 text-slate-500 dark:bg-slate-800"
                          }`}
                        >
                          {src.active ? "ACTIVE" : "PAUSED"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSourceHandler(src.id, src.name)}
                          title={locale === "VI" ? "Xóa nguồn" : "Delete source"}
                          aria-label={`Delete ${src.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 text-slate-400 hover:border-violet-500 hover:text-violet-400 dark:border-slate-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        </>
        )}
      </main>
    </div>
  );
}
