export interface PlanetItem {
  slug: string;
  nameVi: string;
  nameEn: string;
  colorHex: string;
}

export interface StorySourceLink {
  name: string;
  url: string;
}

export interface StoryPreview {
  id: string;
  slug: string;
  planetSlug: string;
  title: string;
  titleEn: string;
  titleUnaccent: string;
  coverImageUrl: string;
  heatScore: number;
  sourceCount: number;
  publishedAtLabel: string;
  tldrVi: string[];
  tldrEn: string[];
  eli5Vi: string;
  eli5En: string;
  sources: StorySourceLink[];
}

export const PLANETS: PlanetItem[] = [
  { slug: "ai-tech", nameVi: "Công nghệ & AI", nameEn: "Tech & AI", colorHex: "#8B5CF6" },
  { slug: "saigon", nameVi: "Sài Gòn", nameEn: "Saigon", colorHex: "#06B6D4" },
  { slug: "finance", nameVi: "Tài chính", nameEn: "Finance", colorHex: "#10B981" },
  { slug: "career", nameVi: "Sự nghiệp", nameEn: "Career", colorHex: "#F97316" },
  { slug: "culture", nameVi: "Giải trí", nameEn: "Culture", colorHex: "#EC4899" },
  { slug: "gaming", nameVi: "Gaming", nameEn: "Gaming", colorHex: "#3B82F6" },
];

export const MOCK_STORIES: StoryPreview[] = [
  {
    id: "st-1",
    slug: "tuyen-metro-so-1-ben-thanh-suoi-tien-mo-rong-ket-noi-xe-buyt-dien",
    planetSlug: "saigon",
    title: "Tuyến Metro số 1 Bến Thành - Suối Tiên mở rộng mạng lưới xe buýt điện kết nối Khu Công Nghệ Cao",
    titleEn: "HCMC Metro Line 1 Expands Electric Feeder Bus Network to Saigon Hi-Tech Park",
    titleUnaccent: "tuyen metro so 1 ben thanh suoi tien mo rong mang luoi xe buyt dien ket noi khu cong nghe cao sai gon",
    coverImageUrl: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1400&q=80",
    heatScore: 98.4,
    sourceCount: 7,
    publishedAtLabel: "18 phút trước",
    tldrVi: [
      "17 tuyến xe buýt điện gom khách mới chạy trực tiếp từ các ga Metro số 1 vào Làng Đại Học và Khu Công Nghệ Cao.",
      "Sinh viên được hỗ trợ giá vé tháng tích hợp thanh toán không tiền mặt qua QR/EMV.",
      "Thời gian di chuyển từ Thủ Đức vào trung tâm Quận 1 rút xuống còn khoảng 28 phút giờ cao điểm.",
    ],
    tldrEn: [
      "17 new electric feeder bus routes connect Metro Line 1 stations directly to Thu Duc University Village and SHTP.",
      "Students receive discounted monthly passes with QR and contactless EMV payment.",
      "Peak-hour commute from Thu Duc to District 1 drops to roughly 28 minutes.",
    ],
    eli5Vi:
      "Nói dễ hiểu: Sinh viên và dân IT làm ở Khu Công Nghệ Cao hay học ở Làng Đại Học giờ không phải chạy xe máy kẹt cứng Xa lộ Hà Nội nữa — bước xuống ga Metro là có xe buýt điện đón tận cổng.",
    eli5En:
      "In plain terms: Tech students and engineers commuting between District 1 and Thu Duc can now skip highway gridlock with direct electric bus transfers at Metro stations.",
    sources: [
      { name: "VnExpress", url: "https://vnexpress.net" },
      { name: "Tuổi Trẻ", url: "https://tuoitre.vn" },
      { name: "Thanh Niên", url: "https://thanhnien.vn" },
    ],
  },
  {
    id: "st-2",
    slug: "bao-cao-luong-it-2026-fullstack-ai-intern-tphcm-tang-nhu-cau",
    planetSlug: "career",
    title: "Báo cáo Lương IT 2026 TP.HCM: Nhu cầu Fullstack Intern biết TypeScript, Cloud Serverless và AI tăng 42%",
    titleEn: "2026 HCMC IT Salary Report: Demand for TypeScript, Serverless & AI Fullstack Interns Jumps 42%",
    titleUnaccent: "bao cao luong it 2026 tphcm nhu cau fullstack intern biet typescript cloud serverless va ai tang 42",
    coverImageUrl: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80",
    heatScore: 94.2,
    sourceCount: 5,
    publishedAtLabel: "42 phút trước",
    tldrVi: [
      "Nhà tuyển dụng ưu tiên ứng viên có dự án thật triển khai Cloud Serverless, Docker, Redis và bảo mật API.",
      "Các dự án CRUD cơ bản giảm mạnh tỷ lệ qua vòng lọc CV so với dự án có tích hợp AI thực dụng và kiểm thử.",
      "Phụ cấp thực tập tại các công ty Product và MNC ở TP.HCM dao động 4–9 triệu đồng/tháng.",
    ],
    tldrEn: [
      "Employers prioritize candidates with live Serverless Cloud deployments, Redis caching, and API security.",
      "Basic CRUD portfolios see lower screening pass rates compared to applied AI + real-world architecture projects.",
      "Internship allowances at HCMC product firms and MNCs range from 4M to 9M VND/month.",
    ],
    eli5Vi:
      "Tóm lại cho sinh viên năm 3–4: Làm web bán hàng CRUD giống nhau không còn đủ tạo khác biệt; một sản phẩm live thật có đa Database, bảo mật và AI giải quyết bài toán đời thực sẽ giúp CV lọt thẳng mắt Tech Lead.",
    eli5En:
      "Bottom line for CS students: Generic CRUD clones no longer stand out; shipping a live multi-DB, secure AI product gets you straight to technical interviews.",
    sources: [
      { name: "ITviec Blog", url: "https://itviec.com" },
      { name: "TopDev", url: "https://topdev.vn" },
      { name: "GenK", url: "https://genk.vn" },
    ],
  },
  {
    id: "st-3",
    slug: "google-gemini-flash-cap-nhat-structured-output-va-embedding-toc-do-cao",
    planetSlug: "ai-tech",
    title: "Google nâng cấp Gemini Flash: Tốc độ xuất JSON có cấu trúc và Embedding tiếng Việt tăng gấp đôi",
    titleEn: "Google Upgrades Gemini Flash: 2x Faster Structured JSON & Vietnamese Embeddings",
    titleUnaccent: "google nang cap gemini flash toc do xuat json co cau truc va embedding tieng viet tang gap doi",
    coverImageUrl: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80",
    heatScore: 91.7,
    sourceCount: 6,
    publishedAtLabel: "1 giờ trước",
    tldrVi: [
      "Độ trễ phản hồi cho tác vụ tóm tắt đa nguồn và trích xuất JSON giảm xuống dưới 600ms.",
      "Chất lượng vector 768 chiều cho tiếng Việt cải thiện rõ rệt khả năng gom cụm tin tức trùng chủ đề.",
      "Hạn mức Free Tier trên Google AI Studio tiếp tục hỗ trợ tốt cho sinh viên và startup giai đoạn đầu.",
    ],
    tldrEn: [
      "Latency for multi-source summarization and strict JSON schema outputs drops below 600ms.",
      "768-dimensional Vietnamese embeddings deliver sharper semantic clustering accuracy.",
      "Google AI Studio free tier remains generous for students and early-stage builders.",
    ],
    eli5Vi:
      "Lập trình viên giờ có thể xây hệ thống đọc hiểu tiếng Việt, tóm tắt báo chí và tìm kiếm ngữ nghĩa với tốc độ chớp nhoáng mà gần như không tốn chi phí vận hành.",
    eli5En:
      "Developers can now build fast Vietnamese news summarization and semantic search pipelines at near-zero operating cost.",
    sources: [
      { name: "Google AI Blog", url: "https://blog.google" },
      { name: "The Verge", url: "https://theverge.com" },
      { name: "Hacker News", url: "https://news.ycombinator.com" },
    ],
  },
];
