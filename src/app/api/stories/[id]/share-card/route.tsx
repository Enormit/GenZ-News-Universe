import fs from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import QRCode from "qrcode";
import { getCurrentAuth } from "@/be/services/auth";
import { fetchStories } from "@/be/services/data-service";
import { PLANETS } from "@/shared/mock-data";

export const runtime = "nodejs";

interface LoadedFont {
  name: string;
  data: ArrayBuffer;
  weight: 500 | 700;
  style: "normal";
}

let cachedFonts: LoadedFont[] | null = null;

async function fetchGoogleTtf(weight: 500 | 700): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@${weight}&display=swap`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
        },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!cssRes.ok) return null;
    const cssText = await cssRes.text();
    const match = cssText.match(/src:\s*url\((https:\/\/[^)]+\.ttf)\)/i);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(3500) });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

async function readLocalFallbackFont(paths: string[]): Promise<ArrayBuffer | null> {
  for (const p of paths) {
    try {
      const buf = await fs.readFile(p);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    } catch {
      // try next path
    }
  }
  return null;
}

async function loadVietnameseFonts(): Promise<LoadedFont[]> {
  if (cachedFonts) return cachedFonts;

  const [g500, g700] = await Promise.all([fetchGoogleTtf(500), fetchGoogleTtf(700)]);
  const regular =
    g500 ??
    (await readLocalFallbackFont([
      "C:/Windows/Fonts/segoeui.ttf",
      "C:/Windows/Fonts/arial.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]));
  const bold =
    g700 ??
    (await readLocalFallbackFont([
      "C:/Windows/Fonts/segoeuib.ttf",
      "C:/Windows/Fonts/arialbd.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ])) ??
    regular;

  const fonts: LoadedFont[] = [];
  if (regular) {
    fonts.push({ name: "Be Vietnam Pro", data: regular, weight: 500, style: "normal" });
  }
  if (bold) {
    fonts.push({ name: "Be Vietnam Pro", data: bold, weight: 700, style: "normal" });
  }
  cachedFonts = fonts;
  return fonts;
}

function getR2Client(): { client: S3Client; bucket: string } | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();

  if (
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucket ||
    [accountId, accessKeyId, secretAccessKey, bucket].some((v) => v.includes("your_"))
  ) {
    return null;
  }

  return {
    bucket,
    client: new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}

function clampText(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const locale = new URL(req.url).searchParams.get("locale") === "EN" ? "EN" : "VI";
  const stories = await fetchStories();
  const story = stories.find((s) => s.id === id || s.slug === id);

  if (!story) {
    return NextResponse.json({ success: false, error: "Story not found" }, { status: 404 });
  }

  const r2 = getR2Client();
  const r2Key = `share-cards/${story.id}-${locale.toLowerCase()}-v1.png`;

  if (r2) {
    try {
      const existing = await r2.client.send(
        new GetObjectCommand({ Bucket: r2.bucket, Key: r2Key })
      );
      if (existing.Body) {
        const bytes = await existing.Body.transformToByteArray();
        return new NextResponse(Buffer.from(bytes), {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "private, max-age=300",
          },
        });
      }
    } catch {
      // Cache miss or R2 error -> generate directly
    }
  }

  const planet = PLANETS.find((p) => p.slug === story.planetSlug);
  const planetLabel = locale === "VI" ? planet?.nameVi || story.planetSlug : planet?.nameEn || story.planetSlug;
  const headline = clampText(locale === "VI" ? story.title : story.titleEn, 155);
  const bullets = (locale === "VI" ? story.tldrVi : story.tldrEn)
    .slice(0, 3)
    .map((b) => clampText(b, 150));
  const insight = clampText(
    locale === "VI"
      ? story.whyItMattersVi || story.eli5Vi
      : story.whyItMattersEn || story.eli5En,
    190
  );
  const sourceNames =
    story.sources
      .map((s) => s.name)
      .filter(Boolean)
      .slice(0, 4)
      .join(" · ") || "GenZ News Universe";

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const shareUrl = `${baseUrl}/?story=${encodeURIComponent(story.id)}`;
  const qrDataUrl = await QRCode.toDataURL(shareUrl, {
    width: 220,
    margin: 1,
    color: { dark: "#040711", light: "#ECFEFF" },
  });

  const fonts = await loadVietnameseFonts();

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 64px",
          background: "linear-gradient(155deg, #040711 0%, #0B132B 52%, #111936 100%)",
          color: "#F8FAFC",
          fontFamily: '"Be Vietnam Pro", sans-serif',
        }}
      >
        {/* Top Brand + Topic + Heat */}
        <div style={{ display: "flex", flexDirection: "column", gap: "36px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                padding: "12px 24px",
                borderRadius: "999px",
                backgroundColor: "rgba(34, 211, 238, 0.12)",
                border: "2px solid rgba(34, 211, 238, 0.35)",
                color: "#67E8F9",
                fontSize: "24px",
                fontWeight: 700,
                letterSpacing: "2px",
              }}
            >
              <span>GENZ NEWS UNIVERSE</span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  padding: "12px 22px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(99, 102, 241, 0.18)",
                  border: "2px solid rgba(129, 140, 248, 0.45)",
                  color: "#C7D2FE",
                  fontSize: "24px",
                  fontWeight: 700,
                }}
              >
                <span>{planetLabel}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "12px 22px",
                  borderRadius: "999px",
                  backgroundColor: "#22D3EE",
                  color: "#040711",
                  fontSize: "24px",
                  fontWeight: 700,
                }}
              >
                <span>{`HEAT ${story.heatScore}`}</span>
              </div>
            </div>
          </div>

          {/* Headline */}
          <div
            style={{
              display: "flex",
              fontSize: "52px",
              fontWeight: 700,
              lineHeight: 1.24,
              color: "#FFFFFF",
              letterSpacing: "-0.5px",
            }}
          >
            {headline}
          </div>
        </div>

        {/* Center: 3 TL;DR Bullets + Why It Matters */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "28px",
            padding: "44px",
            borderRadius: "36px",
            backgroundColor: "rgba(15, 23, 42, 0.78)",
            border: "2px solid rgba(56, 189, 248, 0.28)",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "22px",
              fontWeight: 700,
              color: "#38BDF8",
              letterSpacing: "2.5px",
            }}
          >
            <span>{locale === "VI" ? "TÓM TẮT 10 GIÂY" : "10-SECOND TL;DR"}</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {bullets.map((bullet, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "18px",
                  fontSize: "30px",
                  lineHeight: 1.42,
                  color: "#E2E8F0",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "36px",
                    height: "36px",
                    marginTop: "4px",
                    borderRadius: "999px",
                    backgroundColor: "rgba(34, 211, 238, 0.18)",
                    color: "#22D3EE",
                    fontSize: "20px",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  <span>{String(idx + 1)}</span>
                </div>
                <div style={{ display: "flex", flex: 1 }}>{bullet}</div>
              </div>
            ))}
          </div>

          {insight && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                marginTop: "8px",
                padding: "24px 28px",
                borderRadius: "24px",
                backgroundColor: "rgba(16, 185, 129, 0.1)",
                border: "2px solid rgba(16, 185, 129, 0.3)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "20px",
                  fontWeight: 700,
                  color: "#34D399",
                  letterSpacing: "1.5px",
                }}
              >
                <span>{locale === "VI" ? "TÁC ĐỘNG THỰC TẾ" : "WHY IT MATTERS"}</span>
              </div>
              <div style={{ display: "flex", fontSize: "26px", lineHeight: 1.4, color: "#D1FAE5" }}>
                {insight}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Sources + QR */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "32px",
            padding: "32px 36px",
            borderRadius: "32px",
            backgroundColor: "rgba(8, 12, 24, 0.86)",
            border: "2px solid rgba(99, 102, 241, 0.3)",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", flex: 1 }}>
            <div
              style={{
                display: "flex",
                fontSize: "22px",
                fontWeight: 700,
                color: "#67E8F9",
              }}
            >
              <span>
                {locale === "VI"
                  ? "Quét QR để đọc góc nhìn 360° & hỏi Gemini AI"
                  : "Scan QR for 360° Deep-Dive & Gemini AI Q&A"}
              </span>
            </div>
            <div style={{ display: "flex", fontSize: "22px", color: "#94A3B8" }}>
              {`${locale === "VI" ? "Nguồn" : "Sources"}: ${sourceNames}`}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "12px",
              borderRadius: "24px",
              backgroundColor: "#ECFEFF",
            }}
          >
            <img src={qrDataUrl} alt="QR" width={168} height={168} />
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      fonts: fonts.length > 0 ? fonts : undefined,
    }
  );

  const arrayBuffer = await image.arrayBuffer();
  if (r2) {
    try {
      await r2.client.send(
        new PutObjectCommand({
          Bucket: r2.bucket,
          Key: r2Key,
          Body: Buffer.from(arrayBuffer),
          ContentType: "image/png",
        })
      );
    } catch {
      // Ignore R2 upload error
    }
  }

  return new NextResponse(Buffer.from(arrayBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=300",
    },
  });
}
