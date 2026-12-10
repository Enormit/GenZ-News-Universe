/**
 * Vietnamese Search Normalizer (Layer 1 of Waterfall Search)
 * Handles unaccented Vietnamese + common Telex typos when users forget to enable Unikey/EVKey
 * (e.g., "luowng IT 2026" -> "luong it 2026", "saif gonf" -> "sai gon").
 */
export function removeVietnameseAccents(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

const TELEX_PAIRS: [RegExp, string][] = [
  [/dd/gi, "d"],
  [/aa/gi, "a"],
  [/aw/gi, "a"],
  [/ee/gi, "e"],
  [/oo/gi, "o"],
  [/ow/gi, "o"],
  [/uw/gi, "u"],
];

const COMMON_ENGLISH_WORDS = new Set([
  "news",
  "aws",
  "css",
  "nextjs",
  "nodejs",
  "nestjs",
  "redis",
  "postgres",
  "jobs",
  "apps",
  "tips",
  "tech",
  "devs",
  "code",
  "staff",
  "off",
  "for",
  "from",
]);

export function normalizeTelexQuery(raw: string): {
  rawUnaccent: string;
  telexNormalized: string;
} {
  const rawUnaccent = removeVietnameseAccents(raw);

  const tokens = rawUnaccent.split(/\s+/).map((token) => {
    if (token.length <= 2 || COMMON_ENGLISH_WORDS.has(token) || /^\d+$/.test(token)) {
      return token;
    }

    let cleaned = token;
    for (const [pattern, replacement] of TELEX_PAIRS) {
      cleaned = cleaned.replace(pattern, replacement);
    }

    // Strip trailing Telex tone key (f, s, r, x, j) when preceded by a Vietnamese vowel cluster
    if (/[aeiou][fsrxj]$/.test(cleaned) && cleaned.length >= 3) {
      cleaned = cleaned.slice(0, -1);
    }

    return cleaned;
  });

  return {
    rawUnaccent,
    telexNormalized: tokens.join(" "),
  };
}
