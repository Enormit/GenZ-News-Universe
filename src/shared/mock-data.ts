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

export interface StoryDeepDive {
  facts: string[];
  perspectives: string[];
  outlook: string;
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
  whyItMattersVi?: string;
  whyItMattersEn?: string;
  deepDiveVi?: StoryDeepDive;
  deepDiveEn?: StoryDeepDive;
  sources: StorySourceLink[];
  isTruncatedGuest?: boolean;
  deepGated?: boolean;
}

export const PLANETS: PlanetItem[] = [
  { slug: "ai-tech", nameVi: "Công nghệ & AI", nameEn: "Tech & AI", colorHex: "#8B5CF6" },
  { slug: "saigon", nameVi: "Trong nước & Đô thị", nameEn: "Vietnam & Urban", colorHex: "#06B6D4" },
  { slug: "finance", nameVi: "Tài chính", nameEn: "Finance", colorHex: "#10B981" },
  { slug: "career", nameVi: "Sự nghiệp & IT", nameEn: "Career & IT", colorHex: "#0EA5E9" },
  { slug: "education", nameVi: "Giáo dục", nameEn: "Education", colorHex: "#38BDF8" },
  { slug: "culture", nameVi: "Giải trí", nameEn: "Culture", colorHex: "#A855F7" },
  { slug: "gaming", nameVi: "Gaming", nameEn: "Gaming", colorHex: "#3B82F6" },
  { slug: "sports", nameVi: "Thể thao", nameEn: "Sports", colorHex: "#22C55E" },
  { slug: "health", nameVi: "Sức khỏe", nameEn: "Health", colorHex: "#14B8A6" },
  { slug: "world", nameVi: "Thế giới", nameEn: "World", colorHex: "#6366F1" },
];

export const VALID_PLANET_SLUGS = new Set(PLANETS.map((p) => p.slug));

export const MOCK_STORIES: StoryPreview[] = [
  {
    id: "st-1",
    slug: "tuyen-metro-so-1-ben-thanh-suoi-tien-mo-rong-ket-noi-xe-buyt-dien",
    planetSlug: "saigon",
    title: "Tuyến Metro số 1 Bến Thành - Suối Tiên mở rộng mạng lưới xe buýt điện kết nối Khu Công Nghệ Cao",
    titleEn: "HCMC Metro Line 1 Expands Electric Feeder Bus Network to Saigon Hi-Tech Park",
    titleUnaccent:
      "tuyen metro so 1 ben thanh suoi tien mo rong mang luoi xe buyt dien ket noi khu cong nghe cao sai gon",
    coverImageUrl:
      "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1400&q=80",
    heatScore: 98.4,
    sourceCount: 7,
    publishedAtLabel: "18 phút trước",
    tldrVi: [
      "17 tuyến xe buýt điện mới nối thẳng ga Metro số 1 vào Làng Đại Học và Khu Công Nghệ Cao.",
      "Sinh viên được giảm giá vé tháng tích hợp thanh toán QR và thẻ EMV không chạm.",
      "Thời gian đi từ Thủ Đức vào trung tâm Quận 1 rút còn khoảng 28 phút giờ cao điểm.",
    ],
    tldrEn: [
      "17 new electric feeder bus routes link Metro Line 1 stations to Thu Duc University Village and SHTP.",
      "Students get discounted monthly passes with QR and contactless EMV payment.",
      "Peak commute from Thu Duc to District 1 drops to roughly 28 minutes.",
    ],
    eli5Vi:
      "Hãy hình dung Metro giống trục xương sống lớn chạy dọc Xa lộ Hà Nội, còn 17 tuyến xe buýt điện giống các nhánh xe trung chuyển đón bạn từ tận cổng trường hay công ty ra thẳng ga tàu. Nhờ vậy bạn không cần phải tự chạy xe máy chen chúc giữa kẹt xe và nắng nóng mỗi sáng nữa.",
    eli5En:
      "Think of the Metro as the main highway spine, while the 17 electric buses act as last-mile shuttles picking you up right at your campus or office gate.",
    whyItMattersVi:
      "Sinh viên Làng Đại học và kỹ sư làm ở Khu Công nghệ cao có thể tiết kiệm 40–60 phút kẹt xe mỗi ngày và giảm đáng kể tiền xăng xe hằng tháng.",
    whyItMattersEn:
      "Students and tech workers in Thu Duc can save 40–60 minutes daily and cut monthly fuel expenses.",
    deepDiveVi: {
      facts: [
        "Mạng lưới xe buýt gom khách giải quyết bài toán 'last-mile' (quãng đường từ nhà/trường ra ga tàu) — nguyên nhân chính khiến nhiều người ngại dùng tàu điện trước đây.",
        "Việc tích hợp liên thông vé QR giúp rút ngắn thời gian trung chuyển xuống dưới 5 phút tại các nút giao lớn như Suối Tiên, Thủ Đức và Thảo Điền.",
        "Lượng phương tiện cá nhân đổ vào trục Điện Biên Phủ – Cầu Sài Gòn được kỳ vọng giảm 12–18% trong khung giờ 7h–9h sáng.",
      ],
      perspectives: [
        "Cơ hội: Giảm áp lực giao thông khu Đông, thúc đẩy thói quen di chuyển xanh và tăng giá trị kết nối cho các khu công nghệ – đại học.",
        "Thách thức: Cần đảm bảo tần suất xe buýt gom vào giờ cao điểm (5–8 phút/chuyến) và chỗ gửi xe máy giá rẻ quanh các ga ngoại thành.",
      ],
      outlook:
        "Trong 6 tháng tới, TP.HCM sẽ tiếp tục mở rộng hệ thống vé điện tử liên thông sang cả xe đạp công cộng và các tuyến buýt trục chính.",
    },
    deepDiveEn: {
      facts: [
        "Feeder buses solve the critical 'last-mile' bottleneck that previously kept commuters on personal motorbikes.",
        "Unified QR/EMV ticketing lowers transfer friction to under 5 minutes at major stations like Suoi Tien and Thao Dien.",
        "Private motorbike traffic along the Saigon Bridge corridor is projected to decline by 12–18% during morning rush hours.",
      ],
      perspectives: [
        "Upside: Eases eastern corridor congestion, lowers emissions, and boosts access to university and tech hubs.",
        "Challenge: Requires strict 5–8 minute peak headways and affordable park-and-ride facilities near outer stations.",
      ],
      outlook:
        "Over the next 6 months, unified contactless passes are expected to expand to public bike-share and trunk bus lines.",
    },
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
    titleUnaccent:
      "bao cao luong it 2026 tphcm nhu cau fullstack intern biet typescript cloud serverless va ai tang 42",
    coverImageUrl:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80",
    heatScore: 94.2,
    sourceCount: 5,
    publishedAtLabel: "42 phút trước",
    tldrVi: [
      "Nhu cầu tuyển Intern biết TypeScript, Cloud Serverless, Redis và bảo mật API tăng 42%.",
      "Dự án CRUD cơ bản giảm mạnh tỷ lệ qua vòng lọc CV so với sản phẩm tích hợp AI thực tế.",
      "Phụ cấp thực tập tại các công ty Product và MNC ở TP.HCM đạt mức 4–9 triệu đồng/tháng.",
    ],
    tldrEn: [
      "Demand for interns skilled in TypeScript, Serverless Cloud, Redis, and API security rose 42%.",
      "Basic CRUD portfolios see lower screening pass rates than live applied-AI products.",
      "Internship allowances at HCMC product firms and MNCs range from 4M to 9M VND/month.",
    ],
    eli5Vi:
      "Nếu ví việc đi xin thực tập như mở quán ăn, thì làm web CRUD cơ bản giống bán món ai cũng làm được; còn dựng một sản phẩm chạy thật trên Cloud, có bảo mật và AI giải quyết vấn đề đời thường sẽ giúp nhà tuyển dụng nhớ ngay đến bạn giữa hàng trăm CV.",
    eli5En:
      "Think of portfolio projects like dishes: anyone can serve basic CRUD, whereas shipping a live Cloud + AI app with real security makes your CV stand out immediately.",
    whyItMattersVi:
      "Sinh viên năm 3–4 cần chuyển trọng tâm từ học thuộc framework sang thiết kế hệ thống hoàn chỉnh (CSDL, Caching, Bảo mật, Triển khai Cloud) để vượt qua vòng phỏng vấn.",
    whyItMattersEn:
      "CS students should focus on end-to-end architecture (DB design, caching, auth security, deployment) rather than isolated CRUD demos.",
    deepDiveVi: {
      facts: [
        "Sự phổ biến của các công cụ AI viết code khiến doanh nghiệp không còn đánh giá cao việc code giao diện tĩnh hay CRUD đơn giản.",
        "Hơn 68% tin tuyển dụng Fullstack Intern tại TP.HCM yêu cầu nắm chắc SQL/PostgreSQL, mô hình phân quyền RBAC và triển khai Docker/Serverless.",
        "Nhóm ứng viên có sản phẩm chạy trực tuyến (Live Demo) kèm tài liệu thiết kế hệ thống có tỷ lệ nhận offer cao gấp 2,7 lần.",
      ],
      perspectives: [
        "Cơ hội: Một cá nhân hoàn toàn có thể tự tay xây dựng sản phẩm chuẩn Production với chi phí $0 nhờ hệ sinh thái Serverless hiện đại.",
        "Thách thức: Áp lực kiến thức đầu vào cho vị trí Intern tăng cao, đòi hỏi tư duy hệ thống và kiểm soát bảo mật ngay từ sớm.",
      ],
      outlook:
        "Từ cuối năm 2026, kỹ năng tối ưu chi phí vận hành AI (Caching, Rate Limit, Data Tiering) sẽ trở thành câu hỏi phỏng vấn phổ biến cho cả cấp độ Fresher.",
    },
    deepDiveEn: {
      facts: [
        "AI coding assistants have commoditized basic CRUD, shifting interview focus toward system design and reliability.",
        "Over 68% of HCMC Fullstack Intern listings require relational SQL fluency, RBAC authorization, and Cloud/Docker deployment.",
        "Candidates showcasing live deployed apps with architecture docs receive 2.7x more interview callbacks.",
      ],
      perspectives: [
        "Upside: Individual students can ship production-grade apps at $0 cost using modern Serverless stacks.",
        "Challenge: Higher entry bar for internships, requiring backend security and lifecycle thinking early on.",
      ],
      outlook:
        "By late 2026, AI cost optimization (caching, rate-limiting, data tiering) is set to become standard in Fresher interviews.",
    },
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
    titleUnaccent:
      "google nang cap gemini flash toc do xuat json co cau truc va embedding tieng viet tang gap doi",
    coverImageUrl:
      "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80",
    heatScore: 91.7,
    sourceCount: 6,
    publishedAtLabel: "1 giờ trước",
    tldrVi: [
      "Độ trễ xuất JSON có cấu trúc và tóm tắt đa nguồn giảm xuống dưới 600ms.",
      "Vector 768 chiều cho tiếng Việt cải thiện độ chính xác khi gom cụm tin tức.",
      "Gói miễn phí Google AI Studio tiếp tục hỗ trợ rộng rãi cho nhà phát triển độc lập.",
    ],
    tldrEn: [
      "Latency for strict JSON schemas and summarization drops below 600ms.",
      "768-dimensional Vietnamese embeddings deliver sharper semantic clustering.",
      "Google AI Studio free tier remains accessible for indie developers.",
    ],
    eli5Vi:
      "Trước đây AI trả lời giống một đoạn văn dài nên phần mềm khó bóc tách dữ liệu tự động; bản nâng cấp này giúp AI trả về dữ liệu đóng gói gọn gàng trong nửa giây, lại hiểu tiếng Việt có dấu lẫn không dấu chính xác hơn hẳn.",
    eli5En:
      "Previously AI returned free-form paragraphs hard for apps to parse; this upgrade delivers clean structured data in half a second with stronger Vietnamese comprehension.",
    whyItMattersVi:
      "Các dự án sinh viên và startup Việt có thể tích hợp tìm kiếm ngữ nghĩa và tóm tắt đa ngôn ngữ ngay lập tức mà không lo chậm hay tốn chi phí API cao.",
    whyItMattersEn:
      "Vietnamese builders can ship fast multilingual summarization and semantic search without heavy API bills.",
    deepDiveVi: {
      facts: [
        "Chế độ JSON Schema giúp loại bỏ gần như hoàn toàn lỗi sai định dạng khi Backend đọc kết quả từ mô hình ngôn ngữ lớn.",
        "Độ trễ thấp dưới 600ms cho phép xử lý theo luồng (streaming) và phân loại hàng loạt bài viết ngay trong các hàm Serverless giới hạn timeout.",
        "Kết hợp Embedding với PostgreSQL pgvector tạo ra giải pháp RAG gọn nhẹ thay thế các cơ sở dữ liệu vector tốn kém.",
      ],
      perspectives: [
        "Cơ hội: Giảm mạnh rào cản kỹ thuật khi xây dựng ứng dụng AI tiếng Việt đạt tốc độ thời gian thực.",
        "Thách thức: Lập trình viên vẫn phải thiết kế lớp kiểm soát rate-limit và bộ nhớ đệm (Redis) để tránh hết hạn mức miễn phí khi có đột biến truy cập.",
      ],
      outlook:
        "Xu hướng năm 2026–2027 sẽ ưu tiên các mô hình nhỏ gọn, độ trễ thấp chạy kết hợp cùng cơ sở dữ liệu truyền thống thay vì gọi các mô hình khổng lồ cho mọi tác vụ.",
    },
    deepDiveEn: {
      facts: [
        "Strict JSON schema enforcement virtually eliminates parser crashes in automated Backend pipelines.",
        "Sub-600ms latency makes batch classification feasible inside time-bounded Serverless functions.",
        "Pairing embeddings with PostgreSQL pgvector enables lightweight RAG without dedicated vector DB costs.",
      ],
      perspectives: [
        "Upside: Dramatically lowers barriers to real-time Vietnamese AI applications.",
        "Challenge: Teams still need Redis caching and rate-limiting to protect quotas under traffic spikes.",
      ],
      outlook:
        "Through 2026–2027, compact low-latency models paired with relational DBs will outpace monolithic LLM calls for production workloads.",
    },
    sources: [
      { name: "Google AI Blog", url: "https://blog.google" },
      { name: "The Verge", url: "https://theverge.com" },
      { name: "Hacker News", url: "https://news.ycombinator.com" },
    ],
  },
];
