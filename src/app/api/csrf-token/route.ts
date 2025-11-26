import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
function generateCSRFToken(): string {
  return randomBytes(32).toString("hex");
}
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "127.0.0.1"
  );
}
const tokenRequests = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 10;
const RATE_LIMIT_WINDOW = 300000;
function isRateLimited(clientIP: string): boolean {
  if (process.env.NODE_ENV === "development") return false;
  const now = Date.now();
  const clientData = tokenRequests.get(clientIP);
  if (!clientData || now > clientData.resetTime) {
    tokenRequests.set(clientIP, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    });
    return false;
  }
  if (clientData.count >= RATE_LIMIT) {
    return true;
  }
  clientData.count++;
  return false;
}
export async function GET(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    if (isRateLimited(clientIP)) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 }
      );
    }
    const userAgent = request.headers.get("user-agent") || "";
    if (!/Mozilla|Chrome|Safari|Firefox|Edge/i.test(userAgent)) {
      return NextResponse.json({ error: "Invalid client" }, { status: 403 });
    }
    const csrfToken = generateCSRFToken();
    const response = NextResponse.json({
      token: csrfToken,
      expires: Date.now() + 3600000,
    });
    response.cookies.set("csrf-token", csrfToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 3600,
      path: "/",
    });
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate"
    );
    response.headers.set("Pragma", "no-cache");
    return response;
  } catch (error) {
    console.error("CSRF token generation error:", error);
    return NextResponse.json(
      { error: "Token generation failed" },
      { status: 500 }
    );
  }
}
export async function POST() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}