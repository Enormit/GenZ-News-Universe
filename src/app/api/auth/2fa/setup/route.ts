import crypto from "crypto";
import QRCode from "qrcode";
import { authenticator } from "otplib";
import { NextResponse } from "next/server";
import { getDb } from "@/be/db";
import { user2fa } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";
import { encryptSecret } from "@/be/services/crypto";

export async function POST() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  const secret = authenticator.generateSecret();
  const otpauthUrl = authenticator.keyuri(auth.user.email, "GenZ News Universe", secret);
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 220, margin: 2 });

  const backupCodes = Array.from({ length: 8 }, () =>
    crypto.randomBytes(4).toString("hex").toUpperCase()
  );
  const backupCodesHash = backupCodes.map((code) =>
    crypto.createHash("sha256").update(code).digest("hex")
  );

  const secretEncrypted = encryptSecret(secret);

  await db
    .insert(user2fa)
    .values({
      userId: auth.user.id,
      isEnabled: false,
      secretEncrypted,
      backupCodesHash,
    })
    .onConflictDoUpdate({
      target: user2fa.userId,
      set: {
        isEnabled: false,
        secretEncrypted,
        backupCodesHash,
      },
    });

  return NextResponse.json({
    success: true,
    data: {
      qrDataUrl,
      secret,
      backupCodes,
    },
  });
}
