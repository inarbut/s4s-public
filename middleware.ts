import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { randomBytes, createHash, createHmac } from "crypto";
let blockedIPs = new Set<string>();
let rateLimits = new Map<
  string,
  { count: number; resetTime: number; attempts: number }
>();
let lastIPCheck = 0;
const IP_CHECK_INTERVAL = 300000;
const API_SECRET =
  process.env.API_SECRET || "fallback-secret-key-change-in-production";
const staticHeaders = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-XSS-Protection": "1; mode=block",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Embedder-Policy": "unsafe-none",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const suspiciousPatterns = [
  /bot/i,
  /crawler/i,
  /spider/i,
  /scraper/i,
  /curl/i,
  /wget/i,
  /python/i,
  /postman/i,
  /sqlmap/i,
  /nikto/i,
  /nmap/i,
  /masscan/i,
  /zap/i,
  /burp/i,
  /nuclei/i,
  /httpx/i,
];
const blockedUserAgents = [
  /python-requests/i,
  /go-http-client/i,
  /java/i,
  /okhttp/i,
  /apache-httpclient/i,
];
function generateCSRFToken(): string {
  return randomBytes(32).toString("hex");
}
function validateCSRFToken(token: string): boolean {
  if (!token) return false;
  return token.length === 64 && /^[a-f0-9]+$/.test(token);
}
function generateAPISignature(payload: string, timestamp: number): string {
  const data = `${timestamp}:${payload}`;
  return createHmac("sha256", API_SECRET).update(data).digest("hex");
}
function validateAPISignature(
  payload: string,
  timestamp: number,
  signature: string
): boolean {
  const now = Date.now();
  if (Math.abs(now - timestamp) > 300000) return false;
  const expectedSignature = generateAPISignature(payload, timestamp);
  return (
    createHash("sha256").update(expectedSignature).digest("hex") ===
    createHash("sha256").update(signature).digest("hex")
  );
}
async function loadBlockedIPs() {
  const now = Date.now();
  if (now - lastIPCheck < IP_CHECK_INTERVAL) return;
  lastIPCheck = now;
  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/stamparm/ipsum/master/ipsum.txt"
    );
    const text = await response.text();
    const ips = text
      .split("\n")
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => line.split("\t")[0])
      .filter((ip) => ip && /^\d+\.\d+\.\d+\.\d+$/.test(ip));
    blockedIPs = new Set([...blockedIPs, ...ips]);
  } catch (error) {
    console.error("Failed to load blocked IPs:", error);
  }
}
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIP = request.headers.get("x-real-ip");
  const cfIP = request.headers.get("cf-connecting-ip");
  if (forwarded) {
    const ips = forwarded.split(",").map((ip) => ip.trim());
    return ips[0];
  }
  return realIP || cfIP || "127.0.0.1";
}
function isRateLimited(request: NextRequest): boolean {
  const clientIP = getClientIP(request);
  const now = Date.now();
  const key = `${clientIP}-${request.nextUrl.pathname}`;
  const limit = rateLimits.get(key);
  const maxRequests = request.nextUrl.pathname.startsWith("/api/admin")
    ? 10
    : 30;
  const windowMs = 60000;
  if (!limit || now > limit.resetTime) {
    rateLimits.set(key, { count: 1, resetTime: now + windowMs, attempts: 1 });
    return false;
  }
  if (limit.count >= maxRequests) {
    limit.attempts++;
    if (limit.attempts > 50) {
      blockedIPs.add(clientIP);
      console.log(`Blocked IP ${clientIP} for excessive rate limit violations`);
    }
    return true;
  }
  limit.count++;
  return false;
}
function validateAdminSession(request: NextRequest): boolean {
  try {
    const cookie = request.cookies.get("admin-auth")?.value;
    if (!cookie) return false;
    const decoded = Buffer.from(cookie, "base64").toString("utf8");
    const sessionData = JSON.parse(decoded);
    if (Date.now() > sessionData.expires) {
      return false;
    }
    const currentIp = getClientIP(request);
    if (sessionData.ip !== currentIp) {
      return false;
    }
    return true;
  } catch (error) {
    return false;
  }
}
function isSuspiciousUserAgent(userAgent: string): boolean {
  if (!userAgent || userAgent.length < 10) return true;
  const lowerUA = userAgent.toLowerCase();
  if (suspiciousPatterns.some((pattern) => pattern.test(lowerUA))) return true;
  if (blockedUserAgents.some((pattern) => pattern.test(lowerUA))) return true;
  if (
    !lowerUA.includes("mozilla") &&
    !lowerUA.includes("webkit") &&
    !lowerUA.includes("gecko") &&
    !lowerUA.includes("chrome") &&
    !lowerUA.includes("safari") &&
    !lowerUA.includes("firefox") &&
    !lowerUA.includes("edge") &&
    !lowerUA.includes("opera")
  ) {
    return true;
  }
  return false;
}
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const clientIP = getClientIP(request);
  const userAgent = request.headers.get("user-agent") || "";
  await loadBlockedIPs();
  if (blockedIPs.has(clientIP)) {
    console.log(`Blocked request from IP: ${clientIP}`);
    return new NextResponse("Access denied", { status: 403 });
  }
  if (isSuspiciousUserAgent(userAgent)) {
    console.log(`Suspicious user agent from ${clientIP}: ${userAgent}`);
    return new NextResponse("Access denied", { status: 403 });
  }
  if (isRateLimited(request)) {
    console.log(`Rate limited: ${clientIP} - ${pathname}`);
    return new NextResponse("Too Many Requests", {
      status: 429,
      headers: {
        "Retry-After": "60",
      },
    });
  }
  if (
    pathname.startsWith("/api/admin") &&
    !pathname.includes("/auth") &&
    !pathname.includes("/verify")
  ) {
    if (!validateAdminSession(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  const response = NextResponse.next();
  Object.entries(staticHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  if (pathname.startsWith("/api/")) {
    const csrfToken = generateCSRFToken();
    response.headers.set("X-CSRF-Token", csrfToken);
  }
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|logo.jpg|robots.txt|sitemap.xml).*)",
  ],
};