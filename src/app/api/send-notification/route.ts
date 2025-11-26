import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { createHmac, createHash } from "crypto";
if (!getApps().length) {
  const serviceAccount = {
    type: "service_account",
    project_id: "s4s-kse",
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
  };
  try {
    initializeApp({
      credential: cert(serviceAccount as any),
      projectId: "s4s-kse",
    });
  } catch (error) {
    initializeApp({ projectId: "s4s-kse" });
  }
}
const db = getFirestore();
const requestCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 50;
const RATE_LIMIT_WINDOW = 300000;
const API_SECRET =
  process.env.API_SECRET || "default-dev-secret-do-not-use-in-prod";
const ADMIN_SECRET = process.env.ADMIN_SECRET || "fallback-admin-secret";
interface SecurityEvent {
  type:
    | "suspicious_request"
    | "rate_limit_exceeded"
    | "invalid_signature"
    | "csrf_violation"
    | "blocked_ip"
    | "order_fraud"
    | "bot_detected";
  severity: "low" | "medium" | "high" | "critical";
  ip: string;
  userAgent: string;
  endpoint: string;
  payload?: any;
  details: string;
  timestamp: Timestamp;
  geolocation?: {
    country?: string;
    region?: string;
    city?: string;
  };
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
function isRateLimited(clientIP: string): boolean {
  if (process.env.NODE_ENV === "development") return false;
  const now = Date.now();
  const clientData = requestCounts.get(clientIP);
  if (!clientData || now > clientData.resetTime) {
    requestCounts.set(clientIP, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    });
    return false;
  }
  if (clientData.count >= RATE_LIMIT) return true;
  clientData.count++;
  return false;
}
function validateAPISignature(
  payload: string,
  timestamp: number,
  signature: string
): boolean {
  if (!signature || !timestamp) return false;
  const now = Date.now();
  if (Math.abs(now - timestamp) > 300000) return false;
  const data = `${timestamp}:${payload}`;
  const expectedSignature = createHmac("sha256", API_SECRET)
    .update(data)
    .digest("hex");
  return (
    createHash("sha256").update(expectedSignature).digest("hex") ===
    createHash("sha256").update(signature).digest("hex")
  );
}
function validateCSRFToken(token: string): boolean {
  if (!token) return false;
  return token.length === 64 && /^[a-f0-9]+$/.test(token);
}
async function logSecurityEvent(event: Omit<SecurityEvent, "timestamp">) {
  try {
    await db.collection("security_events").add({
      ...event,
      timestamp: Timestamp.now(),
    });
  } catch (error) {
    console.error("Failed to log security event:", error);
  }
}
export async function POST(request: NextRequest) {
  const clientIP = getClientIP(request);
  const userAgent = request.headers.get("user-agent") || "Unknown";
  try {
    if (isRateLimited(clientIP)) {
      await logSecurityEvent({
        type: "rate_limit_exceeded",
        severity: "medium",
        ip: clientIP,
        userAgent,
        endpoint: "/api/send-notification",
        details: "Rate limit exceeded for notification endpoint",
      });
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 }
      );
    }
    const contentType = request.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      await logSecurityEvent({
        type: "suspicious_request",
        severity: "medium",
        ip: clientIP,
        userAgent,
        endpoint: "/api/send-notification",
        details: "Invalid content type",
      });
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 }
      );
    }
    const csrfToken = request.headers.get("x-csrf-token");
    const apiSignature = request.headers.get("x-api-signature");
    const timestamp = request.headers.get("x-timestamp");
    if (!validateCSRFToken(csrfToken || "")) {
      await logSecurityEvent({
        type: "csrf_violation",
        severity: "high",
        ip: clientIP,
        userAgent,
        endpoint: "/api/send-notification",
        details: "Invalid or missing CSRF token",
      });
      return NextResponse.json(
        { error: "Invalid CSRF token" },
        { status: 403 }
      );
    }
    let body;
    try {
      body = await request.text();
    } catch (error) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }
    if (
      !validateAPISignature(
        body,
        parseInt(timestamp || "0"),
        apiSignature || ""
      )
    ) {
      await logSecurityEvent({
        type: "invalid_signature",
        severity: "high",
        ip: clientIP,
        userAgent,
        endpoint: "/api/send-notification",
        details: "Invalid API signature or timestamp",
        payload: {
          signatureProvided: !!apiSignature,
          timestampProvided: !!timestamp,
        },
      });
      return NextResponse.json(
        { error: "Invalid request signature" },
        { status: 403 }
      );
    }
    let data;
    try {
      data = JSON.parse(body);
    } catch (error) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const required = [
      "customerName",
      "customerSurname",
      "customerEmail",
      "phone",
      "contactMethod",
      "delivery",
      "items",
      "total",
    ];
    for (const field of required) {
      if (!data[field]) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }
    if (
      typeof data.customerName !== "string" ||
      data.customerName.length < 1 ||
      data.customerName.length > 100
    ) {
      return NextResponse.json(
        { error: "Invalid customer name" },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customerEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }
    if (
      !Array.isArray(data.items) ||
      data.items.length === 0 ||
      data.items.length > 20
    ) {
      return NextResponse.json(
        { error: "Invalid items array" },
        { status: 400 }
      );
    }
    const sanitizedData = {
      customerName: data.customerName.trim().slice(0, 100),
      customerSurname: data.customerSurname.trim().slice(0, 100),
      customerEmail: data.customerEmail.trim().toLowerCase().slice(0, 254),
      phone: data.phone.trim().slice(0, 20),
      contactMethod: data.contactMethod,
      delivery: data.delivery.slice(0, 100),
      city: data.city ? data.city.slice(0, 100) : "",
      department: data.department ? data.department.slice(0, 200) : "",
      items: data.items.slice(0, 20).map((item: any) => ({
        name: item.name.slice(0, 200),
        size: item.size.slice(0, 10),
        price: String(item.price).slice(0, 50),
        quantity: Math.min(Math.max(parseInt(item.quantity) || 1, 1), 10),
      })),
      total: String(data.total).slice(0, 50),
    };
    const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
      return NextResponse.json({
        success: true,
        message: "Notification service not configured",
      });
    }
    const deliveryInfo =
      sanitizedData.delivery === "Нова Пошта"
        ? `🏪 Місто: ${sanitizedData.city}\n📦 Відділення: ${sanitizedData.department}`
        : `🚚 Доставка: ${sanitizedData.delivery}`;
    const itemsList = sanitizedData.items
      .map(
        (item: any, index: number) =>
          `${index + 1}. ${item.name} (${item.size}) - ${item.quantity} шт. - ${
            item.price
          } грн`
      )
      .join("\n");
    const message =
      `🛍️ НОВЕ ЗАМОВЛЕННЯ!\n\n` +
      `👤 Ім'я: ${sanitizedData.customerName} ${sanitizedData.customerSurname}\n` +
      `📧 Email: ${sanitizedData.customerEmail}\n` +
      `📞 Телефон: ${sanitizedData.phone}\n` +
      `💬 Зв'язок: ${sanitizedData.contactMethod}\n\n` +
      `${deliveryInfo}\n\n` +
      `📋 Товари:\n${itemsList}\n\n` +
      `💰 Загальна сума: ${sanitizedData.total} грн`;
    await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: message,
          parse_mode: "HTML",
        }),
      }
    );
    return NextResponse.json({
      success: true,
      message: "Notification sent successfully",
    });
  } catch (error: any) {
    console.error("Notification error:", error);
    await logSecurityEvent({
      type: "suspicious_request",
      severity: "low",
      ip: clientIP,
      userAgent,
      endpoint: "/api/send-notification",
      details: `Notification error: ${error.message}`,
      payload: { error: error.message },
    });
    return NextResponse.json(
      {
        error: "Failed to send notification",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal server error",
      },
      { status: 500 }
    );
  }
}
export async function GET() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "https://s4s-merch.com",
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers":
        "Content-Type, X-CSRF-Token, X-API-Signature, X-Timestamp",
      "Access-Control-Allow-Credentials": "true",
    },
  });
}