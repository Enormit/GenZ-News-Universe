import { GoogleGenAI } from "@google/genai";
import { fetchActiveGeminiKey, logAiUsage } from "./data-service";
import { StoryDeepDive, VALID_PLANET_SLUGS } from "@/shared/mock-data";

const MODEL = "gemini-3.5-flash-lite";

async function getClient(overrideKey?: string): Promise<GoogleGenAI> {
  const key = overrideKey?.trim() || (await fetchActiveGeminiKey()).key;
  if (!key) {
    throw new Error(
      "Chưa cấu hình GEMINI_API_KEY. Hãy dán key vào .env.local hoặc cập nhật tại trang /admin."
    );
  }
  return new GoogleGenAI({ apiKey: key });
}

export async function testGeminiConnection(overrideKey?: string): Promise<{
  ok: boolean;
  model: string;
  latencyMs: number;
  message: string;
}> {
  const start = Date.now();
  try {
    const ai = await getClient(overrideKey);
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: "Reply with exactly one word: OK",
    });
    await logAiUsage("SUMMARIZE", MODEL);
    return {
      ok: true,
      model: MODEL,
      latencyMs: Date.now() - start,
      message: (res.text || "OK").trim(),
    };
  } catch (err) {
    return {
      ok: false,
      model: MODEL,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : "Failed to connect to Gemini API",
    };
  }
}

export interface SummarizedNewsPayload {
  planetSlug: string;
  titleVi: string;
  titleEn: string;
  tldrVi: string[];
  tldrEn: string[];
  eli5Vi: string;
  eli5En: string;
  whyItMattersVi: string;
  whyItMattersEn: string;
  deepDiveVi: StoryDeepDive;
  deepDiveEn: StoryDeepDive;
}

function cleanJsonText(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

const TOPIC_CLASSIFICATION_RULES = `Đọc kỹ NỘI DUNG bài viết để chọn chính xác 1 slug phù hợp nhất trong 10 slug sau (không phụ thuộc mù quáng vào tên nguồn):
- "ai-tech": CHỈ DÀNH CHO AI, phần mềm, lập trình, an ninh mạng, chip bán dẫn, phần cứng, smartphone, gadget, robot và kỹ thuật số. TUYỆT ĐỐI KHÔNG xếp sinh học, y học, động vật, côn trùng, thực vật, môi trường hay thiên nhiên vào "ai-tech" kể cả khi bài từ chuyên mục Khoa học.
- "saigon": Đời sống đô thị TP.HCM, giao thông, Metro, thời tiết, hạ tầng trong nước.
- "finance": Chứng khoán, vàng, tiền tệ, ngân hàng, doanh nghiệp, kinh tế vĩ mô.
- "career": Việc làm, lương thưởng, phỏng vấn IT, kỹ năng nghề nghiệp, startup.
- "education": Đại học, thi cử, học bổng, chính sách giáo dục, sinh viên.
- "culture": Âm nhạc, phim ảnh, nghệ sĩ, xu hướng giải trí, mạng xã hội.
- "gaming": Trò chơi điện tử, Esports, máy chơi game, studio game.
- "sports": Bóng đá, giải đấu thể thao trong nước và quốc tế.
- "health": Y tế, y học, sinh học, dịch bệnh, ký sinh trùng, côn trùng/động vật gây bệnh cho người (ví dụ ruồi ăn thịt người, muỗi truyền bệnh...), dinh dưỡng, giấc ngủ, sức khỏe tinh thần và thể chất.
- "world": Thời sự quốc tế, địa chính trị, chính sách các nước lớn, thiên nhiên/môi trường hoặc hiện tượng lạ trên thế giới (nếu không thuộc y tế/sức khỏe).`;

export async function summarizeArticleWithGemini(input: {
  title: string;
  snippet: string;
  sourceName: string;
  fallbackPlanetSlug?: string;
}): Promise<SummarizedNewsPayload | null> {
  const { key } = await fetchActiveGeminiKey();
  if (!key) return null;

  const ai = await getClient(key);
  const prompt = `Bạn là tổng biên tập tin tức công nghệ - đời sống cho người trẻ (Gen Z).
Hãy phân tích bài báo từ nguồn "${input.sourceName}" và trả về DUY NHẤT một đối tượng JSON hợp lệ (không markdown).

1) PHÂN LOẠI CHỦ ĐỀ ("planetSlug"):
${TOPIC_CLASSIFICATION_RULES}

2) PHÂN HÓA 3 CẤP ĐỘ NỘI DUNG KHÁC BIỆT RÕ RỆT (KHÔNG VIẾT NA NÁ NHAU):
- Tầng 1 — TÓM TẮT (tldrVi / tldrEn): Đúng 3 gạch đầu dòng SIÊU NGẮN (10-18 từ/ý), chỉ nêu sự kiện chính, số liệu, kết quả.
- Tầng 2 — DỄ HIỂU (eli5Vi / eli5En + whyItMattersVi / whyItMattersEn):
  + eli5: Dùng giọng trò chuyện đời thường, ví dụ ẩn dụ gần gũi để người ngoài ngành cũng hiểu ngay bản chất trong 2-3 câu (KHÔNG lặp lại câu chữ của tldr).
  + whyItMatters: 1-2 câu nêu rõ chuyện này ảnh hưởng trực tiếp thế nào tới túi tiền, công việc hoặc cuộc sống sinh viên/người trẻ.
- Tầng 3 — PHÂN TÍCH SÂU (deepDiveVi / deepDiveEn): Chuyên sâu, dài và giàu thông tin hơn hẳn:
  + facts: 2-3 luận điểm phân tích nguyên nhân gốc rễ, bối cảnh ngành hoặc số liệu đối chiếu.
  + perspectives: Đúng 2 góc nhìn đa chiều bắt đầu bằng "Cơ hội / Mặt tích cực: ..." và "Thách thức / Rủi ro: ..." (tiếng Anh dùng "Upside: ..." và "Challenge: ...").
  + outlook: 1-2 câu dự báo diễn biến tiếp theo trong 3-12 tháng tới.

3) QUY TẮC NGÔN NGỮ:
- Toàn bộ trường *Vi PHẢI viết bằng tiếng Việt tự nhiên, chuẩn dấu (nếu nguồn gốc tiếng Anh phải dịch trọn vẹn, chỉ giữ tên riêng hoặc thuật ngữ IT thông dụng).
- Toàn bộ trường *En viết bằng tiếng Anh tự nhiên.

Cấu trúc JSON:
{
  "planetSlug": "ai-tech",
  "titleVi": "...",
  "titleEn": "...",
  "tldrVi": ["...", "...", "..."],
  "tldrEn": ["...", "...", "..."],
  "eli5Vi": "...",
  "eli5En": "...",
  "whyItMattersVi": "...",
  "whyItMattersEn": "...",
  "deepDiveVi": {
    "facts": ["...", "..."],
    "perspectives": ["Cơ hội / Mặt tích cực: ...", "Thách thức / Rủi ro: ..."],
    "outlook": "..."
  },
  "deepDiveEn": {
    "facts": ["...", "..."],
    "perspectives": ["Upside: ...", "Challenge: ..."],
    "outlook": "..."
  }
}

Tiêu đề gốc: ${input.title}
Mô tả: ${input.snippet.slice(0, 1000)}`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        },
      });
      await logAiUsage("SUMMARIZE", MODEL);

      const text = res.text;
      if (!text) continue;
      const parsed = JSON.parse(cleanJsonText(text)) as SummarizedNewsPayload;
      if (!parsed.titleVi || !Array.isArray(parsed.tldrVi)) continue;

      const resolvedSlug = VALID_PLANET_SLUGS.has(parsed.planetSlug)
        ? parsed.planetSlug
        : input.fallbackPlanetSlug || "ai-tech";

      return {
        ...parsed,
        planetSlug: resolvedSlug,
      };
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  return null;
}

export async function chatAboutStoryWithGemini(input: {
  question: string;
  locale: "VI" | "EN";
  storyTitle: string;
  storyBullets: string[];
  storySummary: string;
  sources: { name: string; url: string }[];
}): Promise<string> {
  const ai = await getClient();
  const sourcesText = input.sources.map((s, i) => `[${i + 1}] ${s.name} (${s.url})`).join("\n");

  const prompt =
    input.locale === "VI"
      ? `Bạn là trợ lý tin tức trả lời ngắn gọn, khách quan và chính xác dựa trên ngữ cảnh bài viết bên dưới. Khi trích dẫn thông tin, hãy gắn số nguồn như [1], [2]. Không bịa đặt thông tin ngoài ngữ cảnh.

Tiêu đề: ${input.storyTitle}
Tóm tắt: ${input.storyBullets.join(" | ")}
Giải thích: ${input.storySummary}
Nguồn:
${sourcesText}

Câu hỏi của người dùng: ${input.question}`
      : `You are a concise, factual news assistant. Answer strictly based on the article context below and cite sources using [1], [2].

Headline: ${input.storyTitle}
Key points: ${input.storyBullets.join(" | ")}
Context: ${input.storySummary}
Sources:
${sourcesText}

User question: ${input.question}`;

  const res = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
  });
  await logAiUsage("CHAT", MODEL);
  return (res.text || "").trim();
}

/**
 * Re-classifies up to 30 stories into the 10 universe topics in a single Gemini JSON call.
 */
export async function classifyStoriesBatchWithGemini(
  items: Array<{ id: string; title: string; summary: string }>
): Promise<Record<string, string>> {
  if (items.length === 0) return {};
  const batch = items.slice(0, 30);
  const ai = await getClient();

  const listText = batch
    .map(
      (item, index) =>
        `${index + 1}. id="${item.id}" | Tiêu đề: ${item.title} | Tóm tắt: ${item.summary.slice(0, 260)}`
    )
    .join("\n");

  const prompt = `Bạn là tổng biên tập tin tức. Hãy phân loại lại chính xác chủ đề ("planetSlug") cho danh sách bài viết dưới đây.
Trả về DUY NHẤT một JSON object map từ id -> planetSlug (không markdown, không giải thích):
{
  "<id>": "<planetSlug>"
}

QUY TẮC 10 CHỦ ĐỀ:
${TOPIC_CLASSIFICATION_RULES}

DANH SÁCH BÀI VIẾT:
${listText}`;

  const res = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });
  await logAiUsage("SUMMARIZE", MODEL);

  const rawText = res.text;
  if (!rawText) return {};

  const parsed = JSON.parse(cleanJsonText(rawText)) as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const item of batch) {
    const candidate = parsed[item.id];
    if (typeof candidate === "string" && VALID_PLANET_SLUGS.has(candidate)) {
      result[item.id] = candidate;
    }
  }
  return result;
}
