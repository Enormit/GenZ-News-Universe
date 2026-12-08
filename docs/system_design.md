# TÀI LIỆU THIẾT KẾ HỆ THỐNG (SYSTEM DESIGN SPECIFICATION)

**Tên dự án:** GenZ News Universe — Hệ thống Tổng hợp, Phân tích và Cá nhân hóa Tin tức Đa nguồn tích hợp Trí tuệ Nhân tạo  
**Phiên bản:** 1.0  
**Trạng thái:** Phê duyệt thiết kế trước giai đoạn triển khai mã nguồn  
**Nền tảng công nghệ:** TypeScript, Next.js 15 (App Router), Drizzle ORM, Neon PostgreSQL (`pgvector`), Upstash Redis, Cloudflare R2, Google Gemini API, Resend

---

## MỤC LỤC

1. [Tổng quan và Phạm vi Hệ thống](#1-tổng-quan-và-phạm-vi-hệ-thống)
2. [Yêu cầu Chức năng và Phi chức năng](#2-yêu-cầu-chức-năng-và-phi-chức-năng)
3. [Kiến trúc Hệ thống Tổng thể](#3-kiến-trúc-hệ-thống-tổng-thể)
4. [Thiết kế Cơ sở Dữ liệu (ERD)](#4-thiết-kế-cơ-sở-dữ-liệu-erd)
5. [Thiết kế Vòng đời Dữ liệu (Data Lifecycle & Storage Tiering)](#5-thiết-kế-vòng-đời-dữ-liệu-data-lifecycle--storage-tiering)
6. [Biểu đồ Ca sử dụng (Use Case)](#6-biểu-đồ-ca-sử-dụng-use-case)
7. [Thiết kế Luồng Xử lý Tuần tự theo Từng Tính năng](#7-thiết-kế-luồng-xử-lý-tuần-tự-theo-từng-tính-năng)
8. [Thiết kế Phân trang, Tìm kiếm Đa tầng và Đa ngôn ngữ (i18n)](#8-thiết-kế-phân-trang-tìm-kiếm-đa-tầng-và-đa-ngôn-ngữ-i18n)
9. [Thiết kế Giao diện Lập trình Ứng dụng (REST API & CRUD Matrix)](#9-thiết-kế-giao-diện-lập-trình-ứng-dụng-rest-api--crud-matrix)
10. [Phân tích Bảo mật và Đánh giá Rủi ro](#10-phân-tích-bảo-mật-và-đánh-giá-rủi-ro)

---

## 1. Tổng quan và Phạm vi Hệ thống

### 1.1. Bối cảnh và Mục tiêu
Người dùng trẻ thường gặp tình trạng quá tải thông tin từ nhiều nguồn báo chí và diễn đàn mạng xã hội, dẫn đến khó khăn trong việc tổng hợp ngữ cảnh sự kiện và đối chiếu nguồn tin gốc. Hệ thống **GenZ News Universe** được thiết kế nhằm giải quyết bài toán này thông qua việc thu thập dữ liệu hợp pháp từ các nguồn mở (RSS, API công khai), gom cụm sự kiện bằng tìm kiếm vector ngữ nghĩa, tạo bản tóm tắt đa góc nhìn có trích dẫn nguồn gốc minh bạch, và cá nhân hóa bảng tin ngay từ phiên đăng nhập đầu tiên.

### 1.2. Mục tiêu Kỹ thuật
- Vận hành theo mô hình **Serverless** trên hạ tầng điện toán đám mây với chi phí tối thiểu (tận dụng hạn mức miễn phí của Vercel, Neon, Upstash, Cloudflare R2 và Google Gemini API).
- Áp dụng mô hình lưu trữ đa dạng (**Polyglot Persistence**) kết hợp chính sách phân tầng vòng đời dữ liệu nhằm kiểm soát dung lượng cơ sở dữ liệu chính ổn định dưới 150 MB trong quá trình vận hành dài hạn.
- Đảm bảo kiểm soát bảo mật ở mức ứng dụng thương mại: xác thực đa phương thức (Email, OAuth 2.0), xác thực hai yếu tố (2FA TOTP), quản lý thiết bị đăng nhập, thu hồi phiên tức thì, chính sách thay đổi mật khẩu định kỳ 90 ngày và giới hạn truy cập nội dung phía máy chủ.

---

## 2. Yêu cầu Chức năng và Phi chức năng

### 2.1. Yêu cầu Chức năng (Functional Requirements)

| Mã | Phân hệ | Mô tả Yêu cầu |
| :--- | :--- | :--- |
| FR-01 | Xác thực & Bảo mật | Hỗ trợ đăng ký/đăng nhập qua Email (`Argon2id`) và OAuth 2.0 (Google, Facebook, GitHub); tích hợp 2FA TOTP kèm 8 mã dự phòng; theo dõi danh sách thiết bị; đăng xuất thiết bị khác tức thì; nhắc đổi mật khẩu sau 90 ngày và không cho phép lặp lại 3 mật khẩu gần nhất. |
| FR-02 | Cá nhân hóa Onboarding | Tự động điều hướng người dùng đăng nhập lần đầu qua quy trình khảo sát 3 bước (chọn chủ đề, chọn văn phong đọc tin, đánh giá 3 bản tin mẫu) để khởi tạo vector sở thích cá nhân (`user_interest_embedding`). |
| FR-03 | Thu thập & Xử lý AI | Định kỳ thu thập tin tức từ nguồn RSS và API công khai; lọc trùng lặp URL trên Redis; tạo vector 768 chiều để gom cụm tin cùng sự kiện; sinh bản tóm tắt 3 văn phong (TL;DR, giải thích cơ bản, phân tích đa chiều) kèm liên kết trích nguồn gốc. |
| FR-04 | Giới hạn Nội dung & Hỏi đáp AI | Áp dụng kiểm soát nội dung phía máy chủ đối với khách chưa đăng nhập (chỉ trả về phần mở đầu rút gọn và giới hạn 3 lượt xem/ngày); hỗ trợ hỏi đáp AI theo ngữ cảnh bài viết dưới dạng truyền phát luồng (SSE) có trích dẫn nguồn và giới hạn tần suất theo người dùng. |
| FR-05 | Kết bạn & Tương tác Nhóm | Cấp mã định danh công khai (`public_id`), tên người dùng duy nhất (`username`) và mã QR cá nhân để kết bạn; cho phép gắn thẻ (tag) bạn bè vào tin nóng kèm ghi chú và mở luồng thảo luận riêng tư (Private Friend Thread); hỗ trợ xuất thẻ ảnh chia sẻ tỷ lệ 9:16. |
| FR-06 | Tìm kiếm, Phân trang & i18n | Hỗ trợ phân trang dựa trên con trỏ (Cursor-based) theo chủ đề; tìm kiếm tiếng Việt 4 tầng xử lý không dấu, lỗi gõ Telex và sai chính tả nặng; hỗ trợ chuyển đổi song ngữ Việt/Anh (`VI/EN`) cho giao diện và dịch lười có bộ nhớ đệm cho nội dung tin. |
| FR-07 | Thông báo & Nhắc nhở Email | Tự động gửi email tổng hợp tin nóng theo sở thích khi người dùng không hoạt động từ 3 ngày trở lên (có giới hạn tần suất chống làm phiền 7 ngày và liên kết hủy đăng ký một chạm); gửi email cảnh báo thiết bị lạ và nhắc đổi mật khẩu định kỳ. |
| FR-08 | Quản trị Hệ thống (Admin) | Phân quyền RBAC cho vai trò `ADMIN`: thống kê chỉ số hoạt động, CRUD nguồn thu thập, chạy thu thập thủ công, kiểm duyệt/ghim cụm tin, quản lý người dùng, xoay vòng khóa API Gemini (mã hóa AES-256-GCM hoặc đọc từ biến môi trường) và ghi nhật ký kiểm toán. |

### 2.2. Yêu cầu Phi chức năng (Non-Functional Requirements)
- **Hiệu năng:** Thời gian phản hồi trung bình (p95) của API đọc danh sách tin và tìm kiếm cơ bản nhỏ hơn 200 ms; phản hồi từ lớp đệm Redis nhỏ hơn 30 ms.
- **Khả năng mở rộng và Kiểm soát Chi phí:** Tách biệt hoàn toàn dữ liệu văn bản thô (loại bỏ sau khi tóm tắt) và áp dụng cơ chế phân tầng lưu trữ Hot/Warm/Cold để không vượt giới hạn 500 MB của Neon PostgreSQL.
- **Bảo mật:** Không lưu khóa API hoặc bí mật 2FA dưới dạng văn bản thuần trong cơ sở dữ liệu; toàn bộ khóa API Gemini chỉ được quản lý phía máy chủ (`.env` hoặc trang quản trị Admin); dữ liệu nhạy cảm truyền qua HTTPS và cookie `HttpOnly`, `Secure`, `SameSite=Lax`.
- **Khả năng bảo trì:** Toàn bộ mã nguồn viết bằng TypeScript với kiểm tra kiểu tĩnh nghiêm ngặt và xác thực dữ liệu đầu vào bằng thư viện Zod.

---

## 3. Kiến trúc Hệ thống Tổng thể

Hệ thống áp dụng kiến trúc phân tầng không máy chủ (Serverless Layered Architecture) kết hợp mô hình lưu trữ đa dạng. Tệp sơ đồ gốc có thể mở trực tiếp tại [01_architecture_and_data_lifecycle.drawio](file:///c:/Users/phamq/OneDrive/Documents/FullStack/CosmicPulse/docs/diagrams/01_architecture_and_data_lifecycle.drawio).

```mermaid
flowchart TB
    C1["Client Web / PWA"]
    C2["Admin Portal"]

    subgraph API ["Serverless API Layer"]
        A1["Auth & Security"]
        A2["Feed & AI Service"]
        A3["Social & Share"]
        A4["Admin CRUD"]
    end

    subgraph CRON ["Background Workers"]
        W1["News Crawler"]
        W2["Lifecycle Compactor"]
        W3["Reminder Mailer"]
    end

    subgraph DB ["Polyglot Storage"]
        D1[("Neon PostgreSQL")]
        D2[("Upstash Redis")]
        D3[("Cloudflare R2")]
    end

    subgraph EXT ["External Services"]
        E1["Gemini API"]
        E2["Resend / OAuth / Feeds"]
    end

    C1 --> API
    C2 --> API
    API --> DB
    API --> E1
    CRON --> DB
    CRON --> EXT
```

**Chú thích thành phần kiến trúc:**
1. **Tầng Giao diện (Client Web / PWA & Admin Portal):** Triển khai trên Vercel Edge CDN sử dụng Next.js 15 (App Router), hỗ trợ kết xuất phía máy chủ (SSR/ISR), đa ngôn ngữ (`next-intl`) và giao diện theo chủ đề vũ trụ (Dark/Light mode).
2. **Tầng Dịch vụ API (Serverless API Layer):** Xử lý nghiệp vụ theo cấu trúc phân lớp (Route Handler -> Service -> Repository), thực thi kiểm tra phiên đăng nhập qua Redis, giới hạn nội dung phía máy chủ, phân quyền RBAC và truyền phát phản hồi AI theo giao thức Server-Sent Events (SSE).
3. **Tầng Tác vụ Nền (Background Workers):** Vận hành bằng lịch trình tự động (Cloudflare Workers Cron hoặc Upstash QStash) đảm nhiệm 3 luồng độc lập: thu thập tin mỗi 30 phút, nén và phân tầng dữ liệu lúc 02:00 hằng ngày, và quét gửi email nhắc nhở lúc 08:00 hằng ngày.
4. **Tầng Lưu trữ Đa dạng (Polyglot Storage):**
   - **Neon PostgreSQL (`pgvector`, `unaccent`, `pg_trgm`):** Lưu trữ dữ liệu quan hệ cốt lõi, chỉ mục tìm kiếm văn bản tiếng Việt và vector ngữ nghĩa trong 14 ngày đầu.
   - **Upstash Redis:** Lưu tập phiên đăng nhập hợp lệ (cho phép đăng xuất từ xa tức thì), mã tạm 2FA, bộ đếm giới hạn tần suất (Rate Limiter), tập băm URL chống trùng lặp, bảng xếp hạng độ nóng (`ZSET`) và bộ đệm lỗi chính tả tìm kiếm.
   - **Cloudflare R2:** Lưu trữ ảnh đại diện người dùng (tải lên trực tiếp bằng Presigned URL), thẻ ảnh chia sẻ 9:16 và tệp lưu trữ tin cũ dạng nén `.json.gz`.
5. **Dịch vụ Bên ngoài:** Google Gemini API (`gemini-2.5-flash` và `text-embedding-004`) quản lý tập trung qua khóa máy chủ; Resend gửi email giao dịch và nhắc nhở; các nhà cung cấp OAuth 2.0 và nguồn tin công khai.

---

## 4. Thiết kế Cơ sở Dữ liệu (ERD)

Cơ sở dữ liệu quan hệ trên Neon PostgreSQL bao gồm 19 bảng chuẩn hóa, chia thành 4 nhóm nghiệp vụ chính. Tệp sơ đồ chi tiết toàn bộ thuộc tính được lưu tại [02_database_erd.drawio](file:///c:/Users/phamq/OneDrive/Documents/FullStack/CosmicPulse/docs/diagrams/02_database_erd.drawio).

```mermaid
erDiagram
    users ||--o{ oauth_accounts : has
    users ||--o{ user_sessions : owns
    users ||--o| user_2fa : enables
    users ||--o{ password_history : tracks
    users ||--o{ user_planets : follows
    users ||--o{ friendships : connects
    users ||--o{ story_tags : tags
    users ||--o{ notifications : receives
    users ||--o{ bookmarks : saves
    users ||--o{ user_interactions : performs
    users ||--o{ story_chat_messages : asks

    planets ||--o{ user_planets : subscribed_by
    planets ||--o{ sources : provides
    planets ||--o{ story_clusters : categorizes

    sources ||--o{ source_articles : publishes
    story_clusters ||--o{ source_articles : cites
    story_clusters ||--o{ story_tags : tagged_in
    story_clusters ||--o{ bookmarks : bookmarked_in
    story_clusters ||--o{ user_interactions : interacted_on
    story_clusters ||--o{ story_chat_messages : discussed_in

    users ||--o{ ai_usage_logs : triggers
    users ||--o{ audit_logs : executes
```

**Chú thích các nhóm bảng và chỉ mục trọng yếu:**
1. **Nhóm Định danh và Bảo mật:**
   - `users`: Lưu thông tin hồ sơ, `public_id` (định dạng `ZP-XXXXXX`), `username` duy nhất, `password_hash`, `password_changed_at`, `role` (`USER | ADMIN`), `preferred_locale` (`VI | EN`), `preferred_tone`, `user_interest_embedding` (`vector(768)`), `last_active_at` và cấu hình nhận email nhắc nhở.
   - `oauth_accounts`, `user_sessions`, `user_2fa`, `password_history`: Quản lý liên kết OAuth, danh sách thiết bị đang hoạt động, khóa bí mật TOTP mã hóa AES-256-GCM và lịch sử 3 mật khẩu gần nhất.
2. **Nhóm Tin tức, AI và Phân tầng Dữ liệu:**
   - `planets`, `sources`, `story_clusters`, `source_articles`, `story_chat_messages`: Quản lý danh mục chủ đề, nguồn tin RSS/API, cụm sự kiện tổng hợp kèm trường `translations_json` (bộ đệm dịch tiếng Anh), trường `tier` (`HOT | WARM | COLD`), `archive_r2_key` và cột `embedding` (`vector(768)` với chỉ mục HNSW).
3. **Nhóm Cá nhân hóa và Mạng xã hội:**
   - `user_planets`, `user_interactions`, `bookmarks`, `friendships`, `story_tags`, `notifications`: Quản lý sở thích, lịch sử tương tác, quan hệ bạn bè và luồng gắn thẻ hóng tin nhóm.
4. **Nhóm Quản trị và Cấu hình Hệ thống:**
   - `system_settings`: Lưu cấu hình hệ thống bao gồm khóa API Gemini dự phòng đã mã hóa AES-256-GCM do Admin cập nhật.
   - `ai_usage_logs`, `audit_logs`: Ghi nhận lượng token AI tiêu thụ và nhật ký thao tác quản trị.

---

## 5. Thiết kế Vòng đời Dữ liệu (Data Lifecycle & Storage Tiering)

Nhằm ngăn ngừa tình trạng phình dung lượng cơ sở dữ liệu khi thu thập tin tức liên tục, dữ liệu cụm tin tuân theo mô hình chuyển trạng thái 4 giai đoạn:

```mermaid
flowchart LR
    S0["Stage 0: Ingestion"] --> S1["Stage 1: HOT"]
    S1 -->|"Day 15"| S2["Stage 2: WARM"]
    S2 -->|"Day 60"| S3["Stage 3: COLD"]
```

**Chú thích quy trình chuyển tầng và ước lượng dung lượng:**
1. **Stage 0 — Ingestion (Tức thời):** Worker tải nội dung bài gốc trên bộ nhớ RAM, kiểm tra trùng lặp bằng mã băm URL trên Upstash Redis, gọi Gemini tạo tóm tắt và vector. Toàn bộ mã HTML và văn bản thô của bài gốc bị loại bỏ ngay sau khi trích xuất (giảm khoảng 90% dung lượng đầu vào và đảm bảo tuân thủ bản quyền).
2. **Stage 1 — HOT Tier (Ngày 0 đến Ngày 14):** Lưu tại Neon PostgreSQL kèm vector 768 chiều (chỉ mục HNSW) để phục vụ gom cụm bài báo mới và tính điểm gợi ý cá nhân hóa. Với ước lượng 250 cụm tin mới mỗi ngày (~5 KB/cụm), tầng HOT chiếm khoảng **18–25 MB**.
3. **Stage 2 — WARM Tier (Ngày 15 đến Ngày 60):** Tác vụ nén hằng đêm đặt `embedding = NULL` và chuyển `tier = 'WARM'`. Thao tác này giải phóng khoảng 75% dung lượng chiếm dụng của mỗi bản ghi trong khi vẫn giữ nguyên văn bản tóm tắt, liên kết nguồn và khả năng tìm kiếm từ khóa. Tầng WARM chiếm khoảng **40–60 MB**.
4. **Stage 3 — COLD Archive (Sau 60 ngày):** Các cụm tin không có người dùng đánh dấu lưu (Bookmark) hoặc ghim quản trị được tuần tự hóa, nén bằng thuật toán `gzip` và lưu lên Cloudflare R2 (hạn mức miễn phí 10 GB). Cơ sở dữ liệu chính chỉ giữ con trỏ tham chiếu `archive_r2_key`. Khi có truy vấn đọc tin cũ, máy chủ tải tệp nén từ R2 và giải nén theo yêu cầu. Tổng dung lượng Neon PostgreSQL được duy trì ổn định dưới **150 MB**.

---

## 6. Biểu đồ Ca sử dụng (Use Case)

Hệ thống phân định 4 nhóm tác nhân chính: Khách vãng lai (Guest), Người dùng đã xác thực (Authenticated User), Quản trị viên (Admin) và Hệ thống Tác vụ Nền (System Cron). Tệp sơ đồ gốc được lưu tại [03_use_case_diagram.drawio](file:///c:/Users/phamq/OneDrive/Documents/FullStack/CosmicPulse/docs/diagrams/03_use_case_diagram.drawio).

```mermaid
flowchart LR
    G(["Guest"])
    U(["User"])
    A(["Admin"])
    S(["System Cron"])

    subgraph SYS ["GenZ News Universe System"]
        UC1["Xem Feed & Đọc thử (Content Gate)"]
        UC2["Đăng nhập / Đăng ký / OAuth"]
        UC3["Onboarding 30s & Đọc tin 360°"]
        UC4["Kết bạn QR/@handle & Tag bạn bè"]
        UC5["Quản lý 2FA, Thiết bị & Đổi mật khẩu"]
        UC6["Xuất Cosmic Share Card 9:16"]
        UC7["Admin Dashboard, Sources & Users CRUD"]
        UC8["Cập nhật Gemini Key & Audit Logs"]
        UC9["Cào tin 30p, Data Tiering & Gửi Mail"]
    end

    G --> UC1
    G --> UC2
    U --> UC3
    U --> UC4
    U --> UC5
    U --> UC6
    A --> UC7
    A --> UC8
    S --> UC9
```

---

## 7. Thiết kế Luồng Xử lý Tuần tự theo Từng Tính năng

Mỗi chức năng nghiệp vụ trọng tâm được tách thành một biểu đồ tuần tự riêng biệt nhằm làm rõ luồng dữ liệu giữa các thành phần. Toàn bộ 8 biểu đồ chi tiết có trong 8 trang (tabs) của tệp [04_sequence_diagrams.drawio](file:///c:/Users/phamq/OneDrive/Documents/FullStack/CosmicPulse/docs/diagrams/04_sequence_diagrams.drawio).

### 7.1. Luồng Đăng nhập, Xác thực 2FA và Ghi nhận Thiết bị

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth API
    participant P as Neon PG
    participant R as Redis
    participant M as Resend

    C->>A: POST /auth/login (Credentials, User-Agent)
    A->>P: Xác thực mật khẩu & kiểm tra user_2fa
    alt Đã bật 2FA
        A->>R: Lưu temp_2fa_token (TTL 5m)
        A-->>C: Yêu cầu mã OTP 6 số
        C->>A: POST /auth/2fa/verify (tempToken, OTP)
        A->>P: Giải mã AES-256 secret & kiểm tra TOTP
    end
    A->>P: Tạo bản ghi user_sessions (OS, Browser, IP)
    A->>R: SADD session:active:<userId> <sessionId>
    opt Thiết bị mới
        A->>M: Gửi email cảnh báo thiết bị lạ
    end
    A-->>C: Cấp HttpOnly Cookies + Trạng thái Onboarding & 90d Password
```

### 7.2. Luồng Đăng xuất Thiết bị khác và Chính sách Đổi mật khẩu 90 ngày

```mermaid
sequenceDiagram
    participant U as Thiết bị chính
    participant A as Security API
    participant P as Neon PG
    participant R as Redis
    participant O as Thiết bị khác

    U->>A: PATCH /auth/password (oldPass, newPass, logoutOthers)
    A->>P: Kiểm tra không trùng 3 mật khẩu trong password_history
    A->>P: Cập nhật password_hash & password_changed_at = NOW()
    A->>P: Cập nhật revoked_at cho các session khác
    A->>R: SREM session:active:<userId> <otherSessionIds>
    A-->>U: 200 OK
    O->>A: Gửi yêu cầu API bất kỳ
    A->>R: SISMEMBER session:active:<userId> -> false
    A-->>O: 401 Unauthorized (Buộc đăng xuất tức thì)
```

### 7.3. Luồng Onboarding 30 giây (Khởi tạo Vector Sở thích)

```mermaid
sequenceDiagram
    participant C as New User
    participant A as Onboarding API
    participant G as Gemini API
    participant P as Neon PG

    C->>A: POST /me/onboarding (planets, tone, 3 swipes)
    A->>P: Lấy vector 768 chiều của 3 bài mẫu
    A->>G: Tạo vector mô tả các chủ đề đã chọn
    A->>A: Tính trung bình có trọng số -> user_interest_embedding
    A->>P: Lưu user_planets, embedding & onboarding_completed = true
    A-->>C: Trả về danh sách Feed For-You đã cá nhân hóa
```

**Công thức xếp hạng bản tin cá nhân hóa (Hybrid Feed Score):**

$$\text{FeedScore}(u, s) = 0.5 \cdot \text{CosineSim}(\vec{v}_u, \vec{v}_s) + 0.3 \cdot \text{NormHeat}(s) + 0.2 \cdot \text{RecencyDecay}(s)$$

Trong đó $\vec{v}_u$ là vector sở thích người dùng, $\vec{v}_s$ là vector cụm tin, $\text{NormHeat}(s)$ là điểm độ nóng chuẩn hóa từ Redis và $\text{RecencyDecay}(s)$ là hàm suy giảm theo thời gian đăng tải.

### 7.4. Luồng Thu thập Tin tức Tự động và Gom cụm AI

```mermaid
sequenceDiagram
    participant W as Cron Worker
    participant F as RSS / API
    participant R as Redis
    participant G as Gemini API
    participant P as Neon PG

    W->>F: Tải danh sách bài mới từ các nguồn kích hoạt
    W->>R: SISMEMBER url:seen <urlHash> (Loại bài trùng)
    W->>G: Tạo vector 768 chiều cho bài mới
    W->>P: Tìm cụm tin tương đồng (Cosine > 0.85 trong 72h)
    alt Sự kiện mới
        W->>G: Sinh JSON tóm tắt 3 văn phong & loại bỏ HTML gốc
    end
    W->>P: Upsert story_clusters & source_articles
    W->>R: ZADD leaderboard:hot <heatScore> <clusterId>
```

### 7.5. Luồng Giới hạn Nội dung (Server-Side Content Gate) và Hỏi đáp AI

```mermaid
sequenceDiagram
    participant C as Guest / User
    participant A as Story API
    participant R as Redis
    participant P as Neon PG / R2
    participant G as Gemini API

    C->>A: GET /api/stories/:slug
    A->>P: Đọc cụm tin (hoặc tải tệp .gz từ R2 nếu tier = COLD)
    alt Guest chưa đăng nhập
        A->>R: INCR guest:quota:<ipHash>:<date> (Tối đa 3 bài/ngày)
        A-->>C: Cắt nội dung phía Server, trả { gated: true, preview }
    else User đã đăng nhập
        A-->>C: Trả toàn bộ nội dung 3 văn phong & trích nguồn
        C->>A: POST /api/stories/:id/chat (Câu hỏi)
        A->>R: Kiểm tra Rate Limit (10 lượt/ngày/User)
        A->>G: Gửi ngữ cảnh bài viết & nhận phản hồi luồng
        A-->>C: Truyền SSE từng token kèm trích dẫn [1], [2]
    end
```

### 7.6. Luồng Kết bạn qua Mã QR / Tên người dùng, Gắn thẻ Tin nóng và Chia sẻ Thẻ ảnh

```mermaid
sequenceDiagram
    participant A as User A
    participant S as Social / OG API
    participant P as Neon PG
    participant R2 as Vercel OG / R2
    participant B as User B

    A->>S: Quét QR hoặc tìm @username / ZP-XXXXXX
    S->>P: Truy vấn chỉ mục B-Tree -> Gửi lời mời kết bạn (PENDING)
    B->>S: Chấp nhận lời mời (ACCEPTED)
    A->>S: POST /stories/:id/tags (friendId: B, note)
    S->>P: Xác thực quan hệ bạn bè -> Lưu story_tags & notifications
    S-->>B: Gửi thông báo & mở luồng Private Friend Thread
    A->>S: GET /stories/:id/share-card
    S->>R2: Kết xuất ảnh dọc 9:16 (TL;DR + QR) và lưu đệm R2
    S-->>A: Trả tệp ảnh PNG để chia sẻ
```

### 7.7. Luồng Gửi Email Nhắc Tin nóng và Quản trị RBAC

```mermaid
sequenceDiagram
    participant T as Cron / Admin
    participant A as Reminder / Admin API
    participant P as Neon PG
    participant M as Resend
    participant U as User Inbox

    T->>A: [08:00 AM] Kích hoạt Cron nhắc nhở
    A->>P: Quét User offline >= 3 ngày & chưa gửi trong 7 ngày + Top 3 tin hot
    A->>M: Kết xuất mẫu React Email song ngữ (VI/EN) & gửi
    M-->>U: Gửi email kèm liên kết 1-Click Unsubscribe
    A->>P: Cập nhật last_reengage_sent_at = NOW()

    T->>A: [Admin] Cập nhật nguồn tin hoặc xoay vòng Gemini Key
    A->>P: Kiểm tra role === ADMIN -> Mã hóa AES-256 -> Lưu & ghi audit_logs
    A-->>T: Trả kết quả 200 OK
```

---

## 8. Thiết kế Phân trang, Tìm kiếm Đa tầng và Đa ngôn ngữ (i18n)

### 8.1. Chiến lược Phân trang
- **Bảng tin người dùng (Feed theo Chủ đề / For You):** Sử dụng **Keyset / Cursor-Based Pagination** với chỉ mục kết hợp `(planet_id, published_at DESC, id DESC)`. Con trỏ `cursor` được mã hóa Base64 từ cặp `(published_at, id)`, giúp tránh trùng lặp bản ghi khi hệ thống thu thập thêm tin mới và duy trì độ phức tạp truy vấn $O(\log N)$.
- **Bảng dữ liệu Quản trị (`/admin/*`):** Sử dụng **Offset Pagination** (`page`, `limit`, `totalCount`) nhằm hỗ trợ nhảy trang trực tiếp và xuất thống kê.

### 8.2. Kiến trúc Tìm kiếm Tiếng Việt 4 Tầng (Waterfall Search)
Hệ thống kết hợp cơ chế xử lý ngôn ngữ Việt với chỉ mục PostgreSQL và bộ đệm Redis để đạt tốc độ cao và chi phí tối thiểu:
1. **Tầng 1 (Exact + Telex Normalizer + Unaccent — ~5 ms):** Chuẩn hóa chuỗi nhập liệu nếu người dùng quên bật bộ gõ tiếng Việt (ví dụ chuyển đổi tổ hợp phím Telex `luowng` thành `luong`) song song với việc giữ nguyên chuỗi gốc để bảo toàn từ khóa tiếng Anh; truy vấn trên cột `tsvector` đánh chỉ mục GIN.
2. **Tầng 2 (Fuzzy Trigram & Edit Distance — ~15 ms):** Sử dụng extension `pg_trgm` (`word_similarity`) kết hợp khoảng cách chỉnh sửa để xử lý lỗi thiếu ký tự hoặc đảo chữ (ví dụ `luog it`, `metor`).
3. **Tầng 3 (Vector Semantic Fallback — ~180 ms):** Chỉ kích hoạt khi người dùng nhấn xác nhận tìm kiếm (`Enter`) và hai tầng đầu trả về dưới 3 kết quả; sử dụng `text-embedding-004` truy vấn tương đồng ngữ nghĩa trên `pgvector`.
4. **Tầng 4 (AI Query Rewriter & Redis Cache):** Khi chuỗi nhập liệu sai chính tả nghiêm trọng, gọi Gemini Flash chuẩn hóa câu truy vấn và lưu cặp ánh xạ vào Redis (`typo:<raw> -> <corrected>`) để phục vụ các lần tìm kiếm lặp lại trong 1 ms.

### 8.3. Thiết kế Đa ngôn ngữ (VI / EN)
- **Giao diện (UI):** Quản lý bằng thư viện `next-intl` với hai tệp từ điển `messages/vi.json` và `messages/en.json`, lưu tùy chọn người dùng trong cookie và cột `users.preferred_locale`.
- **Nội dung Tin tức AI (Lazy-Translation with Caching):** Bản tóm tắt mặc định được tạo bằng tiếng Việt khi thu thập. Khi người dùng ở chế độ tiếng Anh (`EN`) truy cập một cụm tin chưa có bản dịch, máy chủ gọi Gemini dịch nội dung và lưu đệm vĩnh viễn vào cột `story_clusters.translations_json->'en'` nhằm tái sử dụng cho mọi lượt truy cập sau mà không phát sinh thêm chi phí gọi AI.

---

## 9. Thiết kế Giao diện Lập trình Ứng dụng (REST API & CRUD Matrix)

Toàn bộ API tuân thủ quy chuẩn đầu ra thống nhất `{ success, data, meta, error }`, xác thực lược đồ dữ liệu bằng Zod và cung cấp tài liệu OpenAPI/Swagger tại `/api/docs`.

| Phân hệ | Đường dẫn (Endpoint) | Phương thức | Quyền | Mô tả Nghiệp vụ |
| :--- | :--- | :--- | :--- | :--- |
| **Auth & Security** | `/api/auth/register`, `/login`, `/logout`, `/refresh` | `POST` | Public | Đăng ký, đăng nhập (kiểm tra 2FA & 90 ngày đổi pass), làm mới phiên. |
| | `/api/auth/oauth/:provider` | `GET` | Public | Xác thực OAuth 2.0 (Google, Facebook, GitHub). |
| | `/api/auth/2fa/setup`, `/verify`, `/disable` | `POST` | User | Tạo mã QR TOTP + 8 mã dự phòng, xác thực bật/tắt 2FA. |
| | `/api/auth/sessions` | `GET` | User | Lấy danh sách thiết bị đang đăng nhập. |
| | `/api/auth/sessions/:id`, `/sessions/others` | `DELETE` | User | Thu hồi phiên cụ thể hoặc đăng xuất tất cả thiết bị khác trên Redis. |
| | `/api/auth/password` | `PATCH` | User | Đổi mật khẩu, kiểm tra lịch sử 3 mật khẩu cũ, cập nhật mốc 90 ngày. |
| **Profile & Onboard** | `/api/me/profile` | `GET`, `PATCH` | User | Đọc/cập nhật hồ sơ, đổi `@username`, tùy chỉnh ngôn ngữ `VI/EN` & lịch mail. |
| | `/api/me/avatar/presign` | `POST` | User | Cấp Presigned URL tải ảnh đại diện trực tiếp lên Cloudflare R2. |
| | `/api/me/onboarding` | `POST` | User | Lưu chủ đề, văn phong, 3 lượt quẹt mẫu và tạo vector sở thích. |
| **News & AI** | `/api/stories` | `GET` | Public/User | Danh sách tin phân trang Cursor theo chủ đề, độ nóng hoặc For-You. |
| | `/api/stories/search` | `GET` | Public/User | Tìm kiếm đa tầng (Telex, Unaccent, Fuzzy, Semantic, Query Rewrite). |
| | `/api/stories/:slug` | `GET` | Public/User | Chi tiết cụm tin (Content Gate cho Guest, Lazy-Translation cho `EN`). |
| | `/api/stories/:id/interact` | `POST` | User | Ghi nhận tương tác (View/Like/Swipe) cập nhật vector sở thích & Heat Score. |
| | `/api/stories/:id/chat` | `POST` | User | Hỏi đáp AI theo ngữ cảnh bài viết (SSE Streaming + Rate Limit 10 lượt/ngày). |
| | `/api/stories/:id/share-card` | `GET` | User | Tạo và trả về thẻ ảnh chia sẻ tỷ lệ 9:16. |
| | `/api/bookmarks` | `GET`, `POST`, `DELETE` | User | Quản lý danh sách tin đã lưu theo bộ sưu tập. |
| **Friends & Tagging** | `/api/users/search` | `GET` | User | Tìm kiếm người dùng theo `public_id`, `@username` hoặc tên hiển thị. |
| | `/api/friends/qr-token` | `GET` | User | Tạo dữ liệu mã QR kết bạn cá nhân. |
| | `/api/friends/requests` | `GET`, `POST` | User | Xem danh sách và gửi lời mời kết bạn. |
| | `/api/friends/requests/:id` | `PATCH`, `DELETE` | User | Chấp nhận, từ chối, hủy kết bạn hoặc chặn người dùng. |
| | `/api/stories/:id/tags` | `GET`, `POST` | User | Gắn thẻ bạn bè vào tin nóng và truy xuất luồng thảo luận riêng tư. |
| | `/api/notifications` | `GET`, `PATCH` | User | Lấy danh sách thông báo và đánh dấu đã đọc. |
| **Admin Portal** | `/api/admin/analytics` | `GET` | Admin | Thống kê KPI (DAU/MAU, lưu lượng tin, lượng token AI, dung lượng tầng lưu trữ). |
| | `/api/admin/sources` | `GET`, `POST`, `PATCH`, `DELETE` | Admin | Quản lý nguồn thu thập RSS/API và kích hoạt thu thập thủ công. |
| | `/api/admin/stories/:id` | `PATCH`, `DELETE` | Admin | Ghim bài nổi bật, chỉnh sửa, ẩn/xóa bài hoặc tái tạo tóm tắt AI. |
| | `/api/admin/users` | `GET`, `PATCH` | Admin | Quản lý người dùng, thay đổi phân quyền, khóa/mở khóa tài khoản. |
| | `/api/admin/settings/ai-key` | `PATCH` | Admin | Cập nhật/xoay vòng khóa API Gemini dự phòng (mã hóa AES-256-GCM). |
| **System Crons** | `/api/cron/ingest`, `/lifecycle`, `/reminders` | `POST` | Cron Secret | Kích hoạt định kỳ luồng cào tin, phân tầng dữ liệu và gửi email nhắc nhở. |

---

## 10. Phân tích Bảo mật và Đánh giá Rủi ro

| Rủi ro Kỹ thuật | Cơ chế Phòng ngừa trong Thiết kế |
| :--- | :--- |
| Lộ khóa API Gemini hoặc bị khai thác vượt hạn mức miễn phí | Khóa API chỉ tồn tại phía máy chủ (`.env` hoặc bản mã hóa AES-256-GCM do Admin quản lý); áp dụng Redis Rate Limiting (10 lượt hỏi đáp AI/ngày/người dùng) và chỉ gọi AI tìm kiếm ở Tầng 3–4 khi có xác nhận `Enter`. |
| Vượt rào giới hạn nội dung bằng công cụ trình duyệt (DevTools) | Thực thi cắt nội dung hoàn toàn phía máy chủ (Server-Side Truncation) trước khi trả JSON cho Guest, không gửi toàn văn xuống trình duyệt. |
| Chiếm đoạt phiên đăng nhập hoặc đánh cắp Refresh Token | Lưu danh sách `session_id` hợp lệ trên Redis để hỗ trợ thu hồi tức thì; cung cấp tùy chọn 2FA TOTP; gửi email cảnh báo khi phát hiện thiết bị mới và áp dụng chính sách nhắc đổi mật khẩu 90 ngày. |
| Phình dung lượng cơ sở dữ liệu khi thu thập tin tự động | Không lưu HTML/văn bản thô bài gốc; gom cụm trước khi lưu vector; tự động xóa vector sau 14 ngày (WARM) và nén đẩy sang Cloudflare R2 sau 60 ngày (COLD). |
| Vi phạm bản quyền báo chí hoặc bị chặn IP thu thập | Chỉ thu thập từ nguồn RSS và API công khai hợp lệ; chỉ lưu bản tóm tắt phân tích AI kèm bắt buộc hiển thị nguồn và liên kết trực tiếp về bài viết gốc. |
