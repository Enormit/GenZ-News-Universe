export interface PlanetItem {
  slug: string;
  nameVi: string;
  nameEn: string;
  colorHex: string;
  descriptionVi: string;
  descriptionEn: string;
}

export interface StoryPreview {
  id: string;
  slug: string;
  planetSlug: string;
  titleVi: string;
  titleEn: string;
  tldrVi: string[];
  tldrEn: string[];
  sourceCount: number;
  sources: string[];
  heatScore: number;
  publishedAgo: string;
  tier: "HOT" | "WARM" | "COLD";
  isHero?: boolean;
}

export const PLANETS: PlanetItem[] = [
  {
    slug: "ai-tech",
    nameVi: "AI & Công nghệ",
    nameEn: "AI & Tech",
    colorHex: "#8B5CF6",
    descriptionVi: "Mô hình AI mới, phần mềm, bán dẫn và xu hướng kỹ thuật.",
    descriptionEn: "New AI models, software engineering, chips and tech shifts.",
  },
  {
    slug: "saigon-life",
    nameVi: "Trạm Sài Gòn",
    nameEn: "Saigon Station",
    colorHex: "#06B6D4",
    descriptionVi: "Metro, hạ tầng, sự kiện văn hóa và nhịp sống TP.HCM.",
    descriptionEn: "Metro updates, urban life, events and HCMC happenings.",
  },
  {
    slug: "career-intern",
    nameVi: "Quỹ đạo Sự nghiệp",
    nameEn: "Career & Intern",
    colorHex: "#10B981",
    descriptionVi: "Thị trường tuyển dụng IT, mức lương và kỹ năng cho sinh viên.",
    descriptionEn: "Tech hiring trends, salaries and career skills for Gen Z.",
  },
  {
    slug: "finance",
    nameVi: "Hành tinh Tài chính",
    nameEn: "Personal Finance",
    colorHex: "#F59E0B",
    descriptionVi: "Kinh tế vĩ mô dễ hiểu, chứng khoán và quản lý chi tiêu.",
    descriptionEn: "Accessible macroeconomics, markets and smart budgeting.",
  },
  {
    slug: "pop-culture",
    nameVi: "Tinh vân Giải trí",
    nameEn: "Pop Culture",
    colorHex: "#EC4899",
    descriptionVi: "Âm nhạc, phim ảnh, concert và xu hướng mạng xã hội.",
    descriptionEn: "Music, cinema, concerts and viral cultural moments.",
  },
  {
    slug: "gaming",
    nameVi: "Đấu trường Gaming",
    nameEn: "Gaming & Esports",
    colorHex: "#F97316",
    descriptionVi: "Giải đấu Esports, tựa game mới và cộng đồng game thủ.",
    descriptionEn: "Esports tournaments, major releases and gaming communities.",
  },
];

export const MOCK_STORIES: StoryPreview[] = [
  {
    id: "st-1",
    slug: "luong-it-va-xu-huong-tuyen-dung-fullstack-2026",
    planetSlug: "career-intern",
    titleVi: "Thị trường tuyển dụng Fullstack TP.HCM 2026: TypeScript, AI thực dụng và Serverless lên ngôi",
    titleEn: "HCMC Fullstack Hiring 2026: TypeScript, Practical AI & Serverless Lead Demand",
    tldrVi: [
      "Doanh nghiệp ưu tiên ứng viên Intern/Fresher hiểu rõ SQL, Caching Redis và kiểm soát chi phí Cloud thay vì chỉ làm CRUD cơ bản.",
      "Tích hợp AI có kiểm soát (RAG, Structured Output, Rate Limiting) trở thành điểm cộng nổi bật nhất trong vòng phỏng vấn kỹ thuật.",
      "Các tập đoàn MNC vẫn duy trì nhu cầu ổn định với quy trình sạch, Unit Test và khả năng giao tiếp tiếng Anh.",
    ],
    tldrEn: [
      "Employers prioritize Intern/Fresher candidates who understand SQL, Redis caching, and cloud cost control beyond basic CRUD.",
      "Practical AI integration (RAG, structured outputs, rate limiting) stands out strongly in technical interviews.",
      "MNCs continue steady hiring with emphasis on clean architecture, testing, and English communication.",
    ],
    sourceCount: 6,
    sources: ["ITviec Insights", "TopDev Report", "VnExpress", "CafeF"],
    heatScore: 98,
    publishedAgo: "18m",
    tier: "HOT",
    isHero: true,
  },
  {
    id: "st-2",
    slug: "metro-so-1-ben-thanh-suoi-tien-mo-rong-ket-noi",
    planetSlug: "saigon-life",
    titleVi: "Tuyến Metro số 1 TP.HCM bổ sung hệ thống xe buýt điện gom khách cho sinh viên Làng Đại Học",
    titleEn: "HCMC Metro Line 1 Expands Electric Feeder Buses for University Village Students",
    tldrVi: [
      "Tăng tần suất chuyến giờ cao điểm buổi sáng giúp rút ngắn 35% thời gian di chuyển vào khu vực Quận 1.",
      "Tích hợp thanh toán chạm không tiếp xúc và vé tháng ưu đãi cho học sinh, sinh viên.",
    ],
    tldrEn: [
      "Increased peak-hour frequency cuts commute time to District 1 by 35%.",
      "Contactless payment and discounted student monthly passes are now supported.",
    ],
    sourceCount: 5,
    sources: ["Tuổi Trẻ", "VnExpress", "Thanh Niên"],
    heatScore: 92,
    publishedAgo: "42m",
    tier: "HOT",
  },
  {
    id: "st-3",
    slug: "google-gemini-flash-toi-uu-chi-phi-cho-startup-viet",
    planetSlug: "ai-tech",
    titleVi: "Các sản phẩm AI quy mô nhỏ tối ưu chi phí vận hành $0 nhờ kết hợp Gemini Flash và Vector Tiering",
    titleEn: "Lean AI Products Achieve Near-Zero Cloud Cost Using Gemini Flash & Vector Tiering",
    tldrVi: [
      "Chiến lược lưu vector ngắn hạn (14 ngày) kết hợp lưu trữ lạnh Cloudflare R2 giúp giảm tới 75% dung lượng DB.",
      "Structured Output đảm bảo dữ liệu JSON ổn định khi xây dựng luồng tổng hợp tin tức tự động.",
    ],
    tldrEn: [
      "14-day hot vector retention with Cloudflare R2 cold archiving reduces database footprint by 75%.",
      "Structured JSON outputs improve reliability for automated news aggregation pipelines.",
    ],
    sourceCount: 4,
    sources: ["HackerNews", "GenK", "TechCrunch"],
    heatScore: 87,
    publishedAgo: "1h",
    tier: "HOT",
  },
  {
    id: "st-4",
    slug: "xu-huong-quan-ly-tai-chinh-ca-nhan-genz",
    planetSlug: "finance",
    titleVi: "Gen Z Việt Nam chuyển dịch từ tiết kiệm truyền thống sang đầu tư quỹ mở và ETF định kỳ",
    titleEn: "Vietnamese Gen Z Shifts Toward Automated ETFs & Open-Ended Fund Investing",
    tldrVi: [
      "Số lượng tài khoản đầu tư của nhóm tuổi 20–26 tăng mạnh nhờ công cụ trích tiền tự động hằng tháng.",
      "Các chuyên gia khuyến nghị ưu tiên quỹ dự phòng 3–6 tháng trước khi phân bổ tài sản rủi ro.",
    ],
    tldrEn: [
      "Investment accounts among ages 20–26 grew sharply via automated monthly contributions.",
      "Advisors still emphasize building a 3–6 month emergency fund before taking market risk.",
    ],
    sourceCount: 3,
    sources: ["CafeF", "Vietcetera", "VnEconomy"],
    heatScore: 81,
    publishedAgo: "2h",
    tier: "HOT",
  },
];
