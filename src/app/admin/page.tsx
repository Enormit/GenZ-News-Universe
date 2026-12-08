"use client";

import { useState } from "react";
import {
  Users,
  Newspaper,
  Database,
  Sparkles,
  RefreshCw,
  KeyRound,
  Plus,
  CheckCircle2,
  Shield,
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
import { Navbar } from "@/components/layout/navbar";
import { StarfieldCanvas } from "@/components/cosmic/starfield-canvas";
import { useLocale } from "@/components/providers/locale-provider";

const CHART_DATA = [
  { day: "T2", reads: 1240, stories: 42 },
  { day: "T3", reads: 1680, stories: 51 },
  { day: "T4", reads: 1510, stories: 46 },
  { day: "T5", reads: 2190, stories: 64 },
  { day: "T6", reads: 2640, stories: 72 },
  { day: "T7", reads: 3120, stories: 85 },
  { day: "CN", reads: 2890, stories: 78 },
];

const INITIAL_SOURCES = [
  { id: "s1", name: "VnExpress", url: "https://vnexpress.net/rss/tin-moi-nhat.rss", status: "200 OK", active: true, count: 148 },
  { id: "s2", name: "Tuổi Trẻ", url: "https://tuoitre.vn/rss/tin-moi-nhat.rss", status: "200 OK", active: true, count: 112 },
  { id: "s3", name: "GenK Tech", url: "https://genk.vn/rss/home.rss", status: "200 OK", active: true, count: 86 },
  { id: "s4", name: "Hacker News", url: "https://hnrss.org/frontpage", status: "200 OK", active: true, count: 64 },
];

export default function AdminPage() {
  const { locale } = useLocale();
  const [sources, setSources] = useState(INITIAL_SOURCES);
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceUrl, setNewSourceUrl] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [keyUpdated, setKeyUpdated] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const toggleSource = (id: string) => {
    setSources((prev) => prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  };

  const addSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceUrl.trim()) return;
    setSources((prev) => [
      {
        id: `s-${Date.now()}`,
        name: newSourceName.trim(),
        url: newSourceUrl.trim(),
        status: "PENDING",
        active: true,
        count: 0,
      },
      ...prev,
    ]);
    setNewSourceName("");
    setNewSourceUrl("");
  };

  const handleSync = () => {
    setSyncing(true);
    setTimeout(() => setSyncing(false), 1000);
  };

  const updateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!geminiKeyInput.trim()) return;
    setGeminiKeyInput("");
    setKeyUpdated(true);
    setTimeout(() => setKeyUpdated(false), 2500);
  };

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] font-bold uppercase text-amber-600 dark:text-amber-300">
              <Shield className="h-3.5 w-3.5" />
              ADMIN RBAC
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold text-slate-950 dark:text-white">
              {locale === "VI" ? "Thống kê & Quản trị Hệ thống" : "Admin Analytics & Control"}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleSync}
            className="flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-5 text-sm font-bold text-slate-950 hover:brightness-110 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            <span>{locale === "VI" ? "Chạy cào tin ngay" : "Manual Sync Now"}</span>
          </button>
        </div>

        {/* 4 KPI Cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Users,
              label: locale === "VI" ? "Người dùng hoạt động" : "Active Users (DAU)",
              value: "1,482",
              sub: "+18.4% tuần này",
              accent: "text-cyan-500",
            },
            {
              icon: Newspaper,
              label: locale === "VI" ? "Cụm tin tạo trong 24h" : "Story Clusters (24h)",
              value: "246",
              sub: "92% tỷ lệ lọc trùng Redis",
              accent: "text-amber-500",
            },
            {
              icon: Sparkles,
              label: "Gemini API Quota",
              value: "312 / 1,500",
              sub: "Free Tier ($0.00)",
              accent: "text-emerald-500",
            },
            {
              icon: Database,
              label: "Neon DB (HOT + WARM)",
              value: "84.2 / 500 MB",
              sub: "R2 Cold Archive: 1.4 GB",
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

        {/* Analytics Chart + Admin Gemini Key Rotation */}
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

          {/* Admin Server-side Gemini API Key */}
          <section className="observatory-panel flex flex-col justify-between rounded-[24px] p-6 lg:col-span-4">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-amber-500" />
                <h2 className="font-display text-base font-bold">Gemini API Key (Server)</h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {locale === "VI"
                  ? "Khóa hiện tại đang dùng từ biến môi trường (.env) hoặc bản mã hóa AES-256-GCM trong bảng system_settings."
                  : "Active key is loaded from server .env or AES-256-GCM encrypted override in system_settings."}
              </p>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-100/70 px-3.5 py-2.5 font-mono text-xs dark:border-slate-800 dark:bg-slate-950">
                Active: <span className="text-emerald-500">AIzaSy••••••9xQ2</span>
              </div>

              <form onSubmit={updateKey} className="mt-4 space-y-3">
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="h-10 w-full rounded-full border border-slate-300 bg-white px-4 font-mono text-xs focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="h-10 w-full rounded-full bg-cyan-500 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                >
                  {locale === "VI" ? "Cập nhật & Mã hóa Key" : "Rotate & Encrypt Key"}
                </button>
              </form>
              {keyUpdated && (
                <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-emerald-500">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{locale === "VI" ? "Đã cập nhật khóa mã hóa!" : "Encrypted key updated!"}</span>
                </p>
              )}
            </div>

            <div className="mt-6 border-t border-slate-200 pt-4 font-mono text-[11px] text-slate-500 dark:border-slate-800">
              Data Tiering: HOT (0-14d) → WARM (15-60d) → R2 COLD (&gt;60d)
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
                  <th className="py-3 pr-4">Articles</th>
                  <th className="py-3 text-right">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {sources.map((src) => (
                  <tr key={src.id}>
                    <td className="py-3 pr-4 font-semibold">{src.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500">{src.url}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-500">
                        {src.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">{src.count}</td>
                    <td className="py-3 text-right">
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
