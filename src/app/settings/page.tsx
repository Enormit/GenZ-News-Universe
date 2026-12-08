"use client";

import { useState } from "react";
import {
  User,
  ShieldCheck,
  Smartphone,
  Bell,
  LogOut,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Laptop,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { StarfieldCanvas } from "@/components/cosmic/starfield-canvas";
import { useLocale } from "@/components/providers/locale-provider";

type TabId = "profile" | "security" | "devices" | "notifications";

const INITIAL_DEVICES = [
  {
    id: "d1",
    name: "Chrome on Windows 11",
    location: "Ho Chi Minh City, VN",
    ip: "115.79.24.18",
    lastActive: "Đang hoạt động",
    current: true,
  },
  {
    id: "d2",
    name: "Safari on iPhone 15 Pro",
    location: "Ho Chi Minh City, VN",
    ip: "171.244.10.92",
    lastActive: "2 giờ trước",
    current: false,
  },
  {
    id: "d3",
    name: "Edge on MacBook Air",
    location: "Thu Duc City, VN",
    ip: "42.118.92.14",
    lastActive: "3 ngày trước",
    current: false,
  },
];

export default function SettingsPage() {
  const { locale, setLocale } = useLocale();
  const [tab, setTab] = useState<TabId>("profile");
  const [displayName, setDisplayName] = useState("Nguyễn Minh Đức");
  const [username, setUsername] = useState("minhduc_dev");
  const [bio, setBio] = useState("Fullstack Developer · Ho Chi Minh City");
  const [savedToast, setSavedToast] = useState(false);

  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [devices, setDevices] = useState(INITIAL_DEVICES);
  const [reengageEnabled, setReengageEnabled] = useState(true);
  const [reengageDays, setReengageDays] = useState(3);

  const triggerSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const logoutOtherDevices = () => {
    setDevices((prev) => prev.filter((d) => d.current));
  };

  const tabs = [
    { id: "profile" as TabId, icon: User, label: locale === "VI" ? "Hồ sơ" : "Profile" },
    { id: "security" as TabId, icon: ShieldCheck, label: locale === "VI" ? "Bảo mật & 2FA" : "Security & 2FA" },
    { id: "devices" as TabId, icon: Smartphone, label: locale === "VI" ? "Thiết bị" : "Devices" },
    { id: "notifications" as TabId, icon: Bell, label: locale === "VI" ? "Thông báo" : "Notifications" },
  ];

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
            {locale === "VI" ? "Cài đặt tài khoản" : "Account Settings"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {locale === "VI"
              ? "Quản lý thông tin cá nhân, bảo mật 2FA, phiên đăng nhập và thông báo email."
              : "Manage profile details, 2FA security, active sessions, and email alerts."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Tab Sidebar */}
          <aside className="observatory-panel h-fit rounded-[24px] p-3 lg:col-span-3">
            <nav className="space-y-1">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-slate-950 text-white dark:bg-amber-400 dark:text-slate-950"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Content Panel */}
          <section className="observatory-panel rounded-[28px] p-6 sm:p-8 lg:col-span-9">
            {/* TAB 1: PROFILE */}
            {tab === "profile" && (
              <form onSubmit={triggerSave} className="space-y-5">
                <h2 className="font-display text-xl font-bold">
                  {locale === "VI" ? "Thông tin cá nhân" : "Personal Profile"}
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      {locale === "VI" ? "Tên hiển thị" : "Display Name"}
                    </label>
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="h-11 w-full rounded-full border border-slate-300 bg-white px-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">Username</label>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="h-11 w-full rounded-full border border-slate-300 bg-white px-4 font-mono text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">Bio</label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    {locale === "VI" ? "Ngôn ngữ hiển thị" : "Display Language"}
                  </label>
                  <div className="inline-flex rounded-full border border-slate-300 p-1 dark:border-slate-700">
                    {(["VI", "EN"] as const).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLocale(l)}
                        className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold cursor-pointer ${
                          locale === l
                            ? "bg-cyan-500 text-slate-950"
                            : "text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {l === "VI" ? "Tiếng Việt (VI)" : "English (EN)"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="h-11 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-6 text-sm font-bold text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    {locale === "VI" ? "Lưu thay đổi" : "Save changes"}
                  </button>
                  {savedToast && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
                      <CheckCircle2 className="h-4 w-4" />
                      {locale === "VI" ? "Đã lưu!" : "Saved!"}
                    </span>
                  )}
                </div>
              </form>
            )}

            {/* TAB 2: SECURITY & 2FA & 90D PASSWORD */}
            {tab === "security" && (
              <div className="space-y-6">
                <h2 className="font-display text-xl font-bold">
                  {locale === "VI" ? "Bảo mật & Xác thực 2 lớp (2FA)" : "Security & 2FA"}
                </h2>

                {/* 90-day Password Policy Banner */}
                <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  <div className="text-sm">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {locale === "VI"
                        ? "Chính sách đổi mật khẩu định kỳ 90 ngày"
                        : "90-Day Password Rotation Policy"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {locale === "VI"
                        ? "Mật khẩu hiện tại đã sử dụng 78/90 ngày. Không được trùng với 3 mật khẩu gần nhất."
                        : "Current password age: 78/90 days. Cannot reuse your last 3 passwords."}
                    </p>
                  </div>
                </div>

                {/* 2FA Toggle Box */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
                  <div className="flex items-start gap-3">
                    <KeyRound className="mt-0.5 h-5 w-5 text-cyan-500" />
                    <div>
                      <p className="font-semibold">
                        {locale === "VI" ? "Xác thực 2 yếu tố (TOTP)" : "Two-Factor Authentication (TOTP)"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {locale === "VI"
                          ? "Dùng Google Authenticator hoặc Authy kèm 8 mã dự phòng."
                          : "Use Google Authenticator or Authy with 8 backup codes."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTwoFaEnabled((v) => !v)}
                    className={`h-10 rounded-full px-5 text-xs font-bold cursor-pointer ${
                      twoFaEnabled
                        ? "border border-red-500/40 bg-red-500/10 text-red-500"
                        : "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                    }`}
                  >
                    {twoFaEnabled
                      ? locale === "VI"
                        ? "Tắt 2FA"
                        : "Disable 2FA"
                      : locale === "VI"
                      ? "Bật 2FA ngay"
                      : "Enable 2FA"}
                  </button>
                </div>

                {/* Change Password Form */}
                <form onSubmit={triggerSave} className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
                  <h3 className="font-display text-base font-bold">
                    {locale === "VI" ? "Đổi mật khẩu" : "Change Password"}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="password"
                      placeholder={locale === "VI" ? "Mật khẩu hiện tại" : "Current password"}
                      className="h-11 rounded-full border border-slate-300 bg-white px-4 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="password"
                      placeholder={locale === "VI" ? "Mật khẩu mới" : "New password"}
                      className="h-11 rounded-full border border-slate-300 bg-white px-4 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 rounded-full bg-slate-950 px-5 text-xs font-bold text-white dark:bg-white dark:text-slate-950 cursor-pointer"
                  >
                    {locale === "VI" ? "Cập nhật mật khẩu" : "Update password"}
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: ACTIVE DEVICES & REMOTE LOGOUT */}
            {tab === "devices" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold">
                      {locale === "VI" ? "Thiết bị đang đăng nhập" : "Active Sessions"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {locale === "VI"
                        ? "Thu hồi phiên tức thì qua Redis khi phát hiện thiết bị lạ."
                        : "Revoke sessions immediately via Redis if you spot unrecognized devices."}
                    </p>
                  </div>
                  {devices.length > 1 && (
                    <button
                      type="button"
                      onClick={logoutOtherDevices}
                      className="flex h-10 items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-4 text-xs font-bold text-red-500 hover:bg-red-500/20 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>
                        {locale === "VI" ? "Đăng xuất tất cả thiết bị khác" : "Log out other devices"}
                      </span>
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {devices.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-500">
                          {d.name.includes("iPhone") ? (
                            <Smartphone className="h-5 w-5" />
                          ) : (
                            <Laptop className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <p className="flex items-center gap-2 text-sm font-semibold">
                            <span>{d.name}</span>
                            {d.current && (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-500">
                                CURRENT
                              </span>
                            )}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            {d.location} · IP {d.ip} · {d.lastActive}
                          </p>
                        </div>
                      </div>
                      {!d.current && (
                        <button
                          type="button"
                          onClick={() => setDevices((prev) => prev.filter((x) => x.id !== d.id))}
                          className="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-500 hover:text-red-500 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          {locale === "VI" ? "Đăng xuất" : "Revoke"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: EMAIL RE-ENGAGEMENT */}
            {tab === "notifications" && (
              <div className="space-y-5">
                <h2 className="font-display text-xl font-bold">
                  {locale === "VI" ? "Thông báo & Email nhắc tin nóng" : "Notifications & Hot News Email"}
                </h2>
                <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
                  <div>
                    <p className="font-semibold">
                      {locale === "VI"
                        ? "Gửi Email tổng hợp tin hot khi lâu không online"
                        : "Send hot news digest when inactive"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {locale === "VI"
                        ? "Tự động chọn Top 3 tin nóng theo chủ đề bạn quan tâm."
                        : "Automatically picks Top 3 stories matching your interests."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReengageEnabled((v) => !v)}
                    className={`h-9 rounded-full px-4 text-xs font-bold cursor-pointer ${
                      reengageEnabled
                        ? "bg-emerald-500 text-slate-950"
                        : "border border-slate-300 text-slate-500 dark:border-slate-700"
                    }`}
                  >
                    {reengageEnabled ? "ON" : "OFF"}
                  </button>
                </div>

                {reengageEnabled && (
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {locale === "VI" ? "Nhắc sau khi offline:" : "Remind after offline:"}
                    </span>
                    {[3, 7, 14].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setReengageDays(d)}
                        className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold cursor-pointer ${
                          reengageDays === d
                            ? "bg-amber-500 text-slate-950"
                            : "border border-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {d} {locale === "VI" ? "ngày" : "days"}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
