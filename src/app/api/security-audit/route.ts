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
const RATE_LIMIT = 50;
const RATE_LIMIT_WINDOW = 300000;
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
async function getGeolocation(
  ip: string
): Promise<{ country?: string; region?: string; city?: string } | null> {
  if (ip === "127.0.0.1" || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return null;
  }
  try {
    const response = await fetch(
      `http://ip-api.com/json/${ip}?fields=status,country,regionName,city`
    );
    const data = await response.json();
    if (data.status === "success") {
      return {
        country: data.country,
        region: data.regionName,
        city: data.city,
      };
    }
  } catch (error) {
    console.error("Geolocation lookup failed:", error);
  }
  return null;
}
function validateAdminAuth(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  const adminSecret = request.headers.get("x-admin-secret");
  if (process.env.NODE_ENV === "development") {
    console.log("Auth Debug:", {
      authHeader: authHeader?.substring(0, 20) + "...",
      adminSecret: adminSecret?.substring(0, 10) + "...",
      envSecret: ADMIN_SECRET?.substring(0, 10) + "...",
    });
  }
  if (!authHeader && !adminSecret) return false;
  if (adminSecret && adminSecret.trim() === ADMIN_SECRET.trim()) return true;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.substring(7).trim();
    return token === ADMIN_SECRET.trim();
  }
  return false;
}
async function logSecurityEvent(event: SecurityEvent): Promise<void> {
  try {
    await db.collection("security_audit").add({
      ...event,
      timestamp: Timestamp.now(),
    });
    if (event.severity === "critical" || event.severity === "high") {
      await db.collection("security_alerts").add({
        ...event,
        timestamp: Timestamp.now(),
        acknowledged: false,
      });
    }
  } catch (error) {
    console.error("Failed to log security event:", error);
  }
}
export async function POST(request: NextRequest) {
  try {
    if (!validateAdminAuth(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const clientIP = getClientIP(request);
    if (isRateLimited(clientIP)) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 }
      );
    }
    const body = await request.json();
    const { type, severity, endpoint, payload, details } = body;
    if (!type || !severity || !endpoint || !details) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }
    const userAgent = request.headers.get("user-agent") || "Unknown";
    const geolocation = await getGeolocation(clientIP);
    const securityEvent: SecurityEvent = {
      type,
      severity,
      ip: clientIP,
      userAgent,
      endpoint,
      payload: payload ? JSON.stringify(payload).substring(0, 1000) : undefined,
      details: details.substring(0, 2000),
      timestamp: Timestamp.now(),
      geolocation: geolocation || undefined,
    };
    await logSecurityEvent(securityEvent);
    return NextResponse.json({
      success: true,
      message: "Security event logged",
      eventId: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    });
  } catch (error: any) {
    console.error("Security audit error:", error);
    return NextResponse.json(
      {
        error: "Failed to log security event",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal error",
      },
      { status: 500 }
    );
  }
}
export async function GET(request: NextRequest) {
  try {
    if (!validateAdminAuth(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const limit = Math.min(
      parseInt(url.searchParams.get("limit") || "50"),
      100
    );
    const severityParam = url.searchParams.get("severity");
    const typeParam = url.searchParams.get("type");
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");
    const buildQuery = () => {
      let query = db.collection("security_audit").orderBy("timestamp", "desc");
      if (severityParam && severityParam !== "all") {
        query = query.where("severity", "==", severityParam);
      }
      if (typeParam && typeParam !== "all") {
        query = query.where("type", "==", typeParam);
      }
      if (startDate) {
        try {
          query = query.where(
            "timestamp",
            ">=",
            Timestamp.fromDate(new Date(startDate))
          );
        } catch (dateError) {
          console.error("Invalid start date:", startDate);
        }
      }
      if (endDate) {
        try {
          query = query.where(
            "timestamp",
            "<=",
            Timestamp.fromDate(new Date(endDate))
          );
        } catch (dateError) {
          console.error("Invalid end date:", endDate);
        }
      }
      return query.limit(limit);
    };
    let snapshot;
    try {
      snapshot = await buildQuery().get();
    } catch (queryError: any) {
      console.error("Firestore query error:", queryError);
      snapshot = await db
        .collection("security_audit")
        .orderBy("timestamp", "desc")
        .limit(limit)
        .get();
    }
    const events = snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        type: data.type || "unknown",
        severity: data.severity || "medium",
        ip: data.ip || "unknown",
        userAgent: data.userAgent || "unknown",
        endpoint: data.endpoint || "unknown",
        details: data.details || "No details",
        timestamp:
          data.timestamp?.toDate?.()?.toISOString() || new Date().toISOString(),
        geolocation: data.geolocation || null,
      };
    });
    let stats = {
      total24h: 0,
      critical24h: 0,
      high24h: 0,
      topIPs: [] as Array<[string, number]>,
    };
    try {
      const statsQuery = await db
        .collection("security_audit")
        .where(
          "timestamp",
          ">=",
          Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000))
        )
        .get();
      const ipCounts: Record<string, number> = {};
      statsQuery.docs.forEach((doc) => {
        const data = doc.data();
        const ip = data.ip || "unknown";
        ipCounts[ip] = (ipCounts[ip] || 0) + 1;
      });
      stats = {
        total24h: statsQuery.size,
        critical24h: statsQuery.docs.filter(
          (doc) => doc.data().severity === "critical"
        ).length,
        high24h: statsQuery.docs.filter((doc) => doc.data().severity === "high")
          .length,
        topIPs: Object.entries(ipCounts)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 10),
      };
    } catch (statsError) {
      console.error("Stats query error:", statsError);
    }
    return NextResponse.json({
      events,
      stats,
      pagination: {
        limit,
        hasMore: events.length === limit,
      },
    });
  } catch (error: any) {
    console.error("Security audit fetch error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch security events",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal error",
        stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
export async function DELETE(request: NextRequest) {
  try {
    if (!validateAdminAuth(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const daysOld = parseInt(url.searchParams.get("daysOld") || "30");
    if (daysOld < 7) {
      return NextResponse.json(
        { error: "Cannot delete events newer than 7 days" },
        { status: 400 }
      );
    }
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
    const oldEvents = await db
      .collection("security_audit")
      .where("timestamp", "<", Timestamp.fromDate(cutoffDate))
      .limit(500)
      .get();
    const batch = db.batch();
    oldEvents.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
    return NextResponse.json({
      success: true,
      message: `Deleted ${oldEvents.size} old security events`,
      deletedCount: oldEvents.size,
    });
  } catch (error: any) {
    console.error("Security audit cleanup error:", error);
    return NextResponse.json(
      {
        error: "Failed to cleanup old events",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal error",
      },
      { status: 500 }
    );
  }
}