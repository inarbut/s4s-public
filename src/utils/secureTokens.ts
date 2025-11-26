import { createHmac, timingSafeEqual } from "crypto";
export interface UnsubscribeTokenData {
  tshirtId: string;
  size: string;
  userEmail: string;
  timestamp: number;
}
export interface TokenValidationResult {
  valid: boolean;
  data?: UnsubscribeTokenData;
  error?: string;
}
export function createSecureUnsubscribeToken(
  tshirtId: string,
  size: string,
  userEmail: string
): string {
  const API_SECRET = process.env.API_SECRET || "fallback-secret";
  const timestamp = Date.now();
  const payload = {
    tshirtId,
    size,
    userEmail,
    timestamp,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64");
  const signature = createHmac("sha256", API_SECRET)
    .update(payloadB64)
    .digest("hex");
  const secureToken = `${payloadB64}.${signature}`;
  return Buffer.from(secureToken).toString("base64");
}
export function validateSecureToken(token: string): TokenValidationResult {
  try {
    const API_SECRET = process.env.API_SECRET || "fallback-secret";
    const secureToken = Buffer.from(token, "base64").toString("utf-8");
    const parts = secureToken.split(".");
    if (parts.length !== 2) {
      return { valid: false, error: "Invalid token format" };
    }
    const [payloadB64, providedSignature] = parts;
    const expectedSignature = createHmac("sha256", API_SECRET)
      .update(payloadB64)
      .digest("hex");
    const providedSigBuffer = Buffer.from(providedSignature, "hex");
    const expectedSigBuffer = Buffer.from(expectedSignature, "hex");
    if (providedSigBuffer.length !== expectedSigBuffer.length) {
      return { valid: false, error: "Invalid signature" };
    }
    if (!timingSafeEqual(providedSigBuffer, expectedSigBuffer)) {
      return { valid: false, error: "Invalid signature" };
    }
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64").toString("utf-8")
    );
    if (!payload.tshirtId || !payload.userEmail || !payload.timestamp) {
      return { valid: false, error: "Invalid payload structure" };
    }
    const now = Date.now();
    const tokenAge = now - payload.timestamp;
    const maxAge = 30 * 24 * 60 * 60 * 1000;
    if (tokenAge > maxAge) {
      return { valid: false, error: "Token expired" };
    }
    return {
      valid: true,
      data: {
        tshirtId: payload.tshirtId,
        size: payload.size,
        userEmail: payload.userEmail,
        timestamp: payload.timestamp,
      },
    };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Token validation failed",
    };
  }
}
export function validateLegacyToken(token: string): TokenValidationResult {
  try {
    const payload = JSON.parse(Buffer.from(token, "base64").toString("utf-8"));
    if (!payload.tshirtId || !payload.userEmail || !payload.timestamp) {
      return { valid: false, error: "Invalid legacy token structure" };
    }
    const now = Date.now();
    const tokenAge = now - payload.timestamp;
    const maxAge = 30 * 24 * 60 * 60 * 1000;
    if (tokenAge > maxAge) {
      return { valid: false, error: "Legacy token expired" };
    }
    return {
      valid: true,
      data: {
        tshirtId: payload.tshirtId,
        size: payload.size || "ANY",
        userEmail: payload.userEmail,
        timestamp: payload.timestamp,
      },
    };
  } catch (error) {
    return {
      valid: false,
      error: "Invalid legacy token format",
    };
  }
}
export function validateUnsubscribeToken(token: string): TokenValidationResult {
  const secureResult = validateSecureToken(token);
  if (secureResult.valid) {
    return secureResult;
  }
  const legacyResult = validateLegacyToken(token);
  if (legacyResult.valid) {
    console.log(
      "Warning: Using legacy token format. Consider regenerating tokens."
    );
    return legacyResult;
  }
  return secureResult;
}