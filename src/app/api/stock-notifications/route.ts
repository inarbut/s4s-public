import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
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
const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW = 300000;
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
export async function POST(request: NextRequest) {
  const clientIP = getClientIP(request);
  const userAgent = request.headers.get("user-agent") || "Unknown";
  try {
    if (isRateLimited(clientIP)) {
      return NextResponse.json(
        {
          success: false,
          error: "Забагато запитів. Спробуйте пізніше.",
        },
        { status: 429 }
      );
    }
    console.log("Stock notification request received from:", clientIP);
    const data = await request.json();
    console.log("Request data:", data);
    const { tshirtId, size, userEmail, userId } = data;
    if (!tshirtId || !userEmail || !userId) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields",
        },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email format",
        },
        { status: 400 }
      );
    }
    const tshirtDoc = await db.collection("tshirts").doc(tshirtId).get();
    const tshirtData = tshirtDoc.exists ? tshirtDoc.data() : null;
    const existingNotification = await db
      .collection("stock_notifications")
      .where("tshirtId", "==", tshirtId)
      .where("userEmail", "==", userEmail)
      .where("active", "==", true)
      .get();
    if (!existingNotification.empty) {
      return NextResponse.json({
        success: true,
        message: "Ви вже підписані на сповіщення для цього товару",
      });
    }
    const notificationData = {
      tshirtId,
      size: size || "ANY",
      userEmail,
      userId,
      active: true,
      createdAt: Timestamp.now(),
      notifiedAt: null,
      unsubscribedAt: null,
      ip: clientIP,
      metadata: {
        tshirtName: tshirtData?.name || "Unknown T-shirt",
        userAgent,
        createdFromPage: "catalog",
      },
    };
    const docRef = await db
      .collection("stock_notifications")
      .add(notificationData);
    console.log("Stock notification created with ID:", docRef.id);
    await db.collection("analytics_events").add({
      type: "stock_notification_created",
      tshirtId,
      userEmail,
      timestamp: Timestamp.now(),
      ip: clientIP,
    });
    return NextResponse.json({
      success: true,
      message:
        "Сповіщення створено успішно! Ми повідомимо вас, коли товар з'явиться в наявності.",
    });
  } catch (error) {
    console.error("Stock notification error:", error);
    await db.collection("error_logs").add({
      type: "stock_notification_error",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: Timestamp.now(),
      ip: clientIP,
      userAgent,
    });
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const token = url.searchParams.get("token");
    if (token) {
      return NextResponse.redirect(
        `https://s4s-merch.com/unsubscribe?token=${token}`,
        301
      );
    }
    return NextResponse.redirect("https://s4s-merch.com/catalog", 301);
  } catch (error) {
    console.error("GET handler error:", error);
    return NextResponse.redirect("https://s4s-merch.com/catalog", 301);
  }
}