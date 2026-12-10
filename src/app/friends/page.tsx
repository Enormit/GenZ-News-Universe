"use client";

import { useEffect, useState } from "react";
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
} from "lucide-react";
import { Navbar } from "@/fe/components/layout/navbar";
import { StarfieldCanvas } from "@/fe/components/cosmic/starfield-canvas";
import { useLocale } from "@/fe/components/providers/locale-provider";

const INITIAL_FRIENDS = [
  { id: "f1", name: "Trần Gia Bảo", username: "giabao_fe", publicId: "ZP-310482", online: true },
  { id: "f2", name: "Lê Thảo Vy", username: "thaovy_ui", publicId: "ZP-728194", online: true },
  { id: "f3", name: "Phạm Hoàng Nam", username: "nam_backend", publicId: "ZP-592011", online: false },
];

const INITIAL_REQUESTS = [
  { id: "r1", name: "Nguyễn Khánh Linh", username: "khanhlinh_ai", publicId: "ZP-994120" },
];

const TAGGED_THREADS = [
  {
    id: "tg1",
    from: "@giabao_fe",
    storyTitle: "Báo cáo Lương IT 2026 TP.HCM: Nhu cầu Fullstack Intern tăng 42%",
    note: "Ê đọc bài này đi, y chang những gì hôm qua tụi mình bàn trước lúc rải CV!",
    time: "12 phút trước",
  },
  {
    id: "tg2",
    from: "@thaovy_ui",
    storyTitle: "Tuyến Metro số 1 mở rộng mạng lưới xe buýt điện kết nối Khu Công Nghệ Cao",
    note: "Mai đi học đỡ kẹt xe Xa lộ Hà Nội rồi nè.",
    time: "1 giờ trước",
  },
];

export default function FriendsPage() {
  const { locale } = useLocale();
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState(INITIAL_FRIENDS);
  const [requests, setRequests] = useState(INITIAL_REQUESTS);

  const myPublicId = "ZP-849201";
  const myUsername = "@minhduc_dev";

  useEffect(() => {
    QRCode.toDataURL(`https://genznewsuniverse.app/connect/${myPublicId}`, {
      width: 220,
      margin: 2,
      color: { dark: "#090D16", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, []);

  const copyId = () => {
    navigator.clipboard?.writeText(`${myUsername} (${myPublicId})`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const acceptRequest = (req: (typeof INITIAL_REQUESTS)[0]) => {
    setRequests((prev) => prev.filter((r) => r.id !== req.id));
    setFriends((prev) => [{ ...req, online: true }, ...prev]);
  };

  const filteredFriends = friends.filter(
    (f) =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.username.toLowerCase().includes(search.toLowerCase()) ||
      f.publicId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
              placeholder={locale === "VI" ? "Tìm @username hoặc ZP-..." : "Search @username or ZP-..."}
              className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 4 Cols: Personal QR Card */}
          <section className="observatory-panel flex flex-col items-center rounded-[28px] p-6 text-center lg:col-span-4">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
              <QrCode className="h-3.5 w-3.5" />
              <span>{myPublicId}</span>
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
              Nguyễn Minh Đức
            </p>
            <p className="font-mono text-xs text-cyan-600 dark:text-cyan-400">{myUsername}</p>

            <button
              type="button"
              onClick={copyId}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-xs font-bold text-slate-950 hover:brightness-110 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>
                {copied
                  ? locale === "VI"
                    ? "Đã sao chép ID!"
                    : "Copied!"
                  : locale === "VI"
                  ? "Sao chép @username & ID"
                  : "Copy @username & ID"}
              </span>
            </button>
          </section>

          {/* Right 8 Cols: Requests, Friends & Tagged Threads */}
          <div className="space-y-6 lg:col-span-8">
            {/* Pending Friend Requests */}
            {requests.length > 0 && (
              <section className="observatory-panel rounded-[24px] p-6">
                <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                  <UserPlus className="h-4 w-4 text-amber-500" />
                  <span>
                    {locale === "VI"
                      ? `Lời mời kết bạn (${requests.length})`
                      : `Friend Requests (${requests.length})`}
                  </span>
                </h2>
                <div className="space-y-3">
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {req.name}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          @{req.username} · {req.publicId}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => acceptRequest(req)}
                          className="flex h-9 items-center gap-1 rounded-full bg-cyan-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{locale === "VI" ? "Chấp nhận" : "Accept"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRequests((prev) => prev.filter((r) => r.id !== req.id))}
                          aria-label="Decline"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 text-slate-500 hover:border-red-500 hover:text-red-500 dark:border-slate-700 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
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
              <div className="space-y-3">
                {TAGGED_THREADS.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                        {item.from}
                      </span>
                      <span className="font-mono text-slate-500">{item.time}</span>
                    </div>
                    <p className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                      <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      <span>{item.storyTitle}</span>
                    </p>
                    <p className="mt-2 rounded-xl bg-slate-100 px-3.5 py-2 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      &ldquo;{item.note}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Friends List */}
            <section className="observatory-panel rounded-[24px] p-6">
              <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
                <Users className="h-4 w-4 text-emerald-500" />
                <span>
                  {locale === "VI"
                    ? `Danh sách bạn bè (${filteredFriends.length})`
                    : `Friends (${filteredFriends.length})`}
                </span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredFriends.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-center gap-3">
                      <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-cyan-500 font-display text-sm font-bold text-slate-950">
                        {f.name.slice(0, 1)}
                        {f.online && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
                        )}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {f.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          @{f.username} · {f.publicId}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
