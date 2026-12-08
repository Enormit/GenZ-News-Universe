export type Locale = "VI" | "EN";

export const dictionaries = {
  VI: {
    brand: "GenZ News Universe",
    nav: {
      feed: "Tin tức",
      onboarding: "Cá nhân hóa",
      login: "Đăng nhập",
    },
    hero: {
      title: "Cập nhật tin nóng đa nguồn trong 15 giây",
      subtitle: "Tổng hợp từ nhiều nguồn báo uy tín, tóm tắt gọn và trích dẫn nguồn gốc rõ ràng.",
      searchPlaceholder: "Tìm kiếm tin tức...",
      ctaOnboard: "Tùy chỉnh chủ đề",
    },
    feed: {
      allPlanets: "Tất cả",
      sources: "nguồn",
      gatedTitle: "Đăng nhập để đọc toàn bộ bài phân tích",
      gatedDesc:
        "Mở khóa phân tích chuyên sâu, hỏi đáp AI theo bài viết, kết bạn và chia sẻ tin nhanh.",
      gatedBtn: "Đăng nhập",
    },
    auth: {
      title: "Đăng nhập GenZ News Universe",
      subtitle: "Cá nhân hóa bảng tin theo sở thích, kết bạn và lưu các bài viết quan trọng.",
      email: "Email",
      password: "Mật khẩu",
      submit: "Đăng nhập",
      demoUser: "Dùng thử tài khoản User",
      demoAdmin: "Dùng thử tài khoản Admin",
    },
    onboarding: {
      step1Title: "Chọn chủ đề bạn quan tâm",
      step2Title: "Chọn cách đọc tin mặc định",
      step3Title: "Đánh giá nhanh 3 tin mẫu",
      next: "Tiếp tục",
    },
  },
  EN: {
    brand: "GenZ News Universe",
    nav: {
      feed: "News",
      onboarding: "Personalize",
      login: "Sign in",
    },
    hero: {
      title: "Catch up on breaking news in 15 seconds",
      subtitle: "Aggregated from trusted sources with concise AI summaries and original links.",
      searchPlaceholder: "Search news...",
      ctaOnboard: "Customize topics",
    },
    feed: {
      allPlanets: "All",
      sources: "sources",
      gatedTitle: "Sign in to read the full breakdown",
      gatedDesc:
        "Unlock in-depth analysis, AI Q&A, friend tagging, and custom share cards.",
      gatedBtn: "Sign in",
    },
    auth: {
      title: "Sign in to GenZ News Universe",
      subtitle: "Personalize your feed, connect with friends, and bookmark key stories.",
      email: "Email",
      password: "Password",
      submit: "Sign in",
      demoUser: "Demo User Account",
      demoAdmin: "Demo Admin Account",
    },
    onboarding: {
      step1Title: "Choose your favorite topics",
      step2Title: "Pick your default reading style",
      step3Title: "Rate 3 sample stories",
      next: "Continue",
    },
  },
} as const;

export type Dictionary = (typeof dictionaries)[Locale];
