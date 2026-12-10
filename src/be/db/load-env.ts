import fs from "fs";
import path from "path";

/**
 * Lightweight .env.local / .env loader for CLI scripts (drizzle-kit, tsx seed/setup)
 * without requiring an external dotenv dependency.
 */
export function loadLocalEnv(): void {
  const cwd = process.cwd();
  const files = [".env.local", ".env"];

  for (const filename of files) {
    const filePath = path.join(cwd, filename);
    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;

      const key = line.slice(0, eqIdx).trim();
      if (!key || process.env[key] !== undefined) continue;

      let value = line.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}
