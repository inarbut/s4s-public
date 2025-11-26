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
const errorCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 20;
const RATE_LIMIT_WINDOW = 300000;
const ADMIN_SECRET = process.env.ADMIN_SECRET || "fallback-admin-secret";
interface ErrorReport {
  message: string;
  stack?: string;
  componentStack?: string;
  errorId: string;
  url: string;
  userAgent: string;
  timestamp: string;
  retryCount: number;
  source: "client-boundary" | "unhandled-rejection" | "manual";
  severity: "low" | "medium" | "high" | "critical";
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
  const clientData = errorCounts.get(clientIP);
  if (!clientData || now > clientData.resetTime) {
    errorCounts.set(clientIP, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return false;
  }
  if (clientData.count >= RATE_LIMIT) return true;
  clientData.count++;
  return false;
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
function categorizeError(
  error: Partial<ErrorReport>
): "low" | "medium" | "high" | "critical" {
  const message = error.message?.toLowerCase() || "";
  const stack = error.stack?.toLowerCase() || "";
  if (message.includes("chunkloa") || message.includes("loading chunk")) {
    return "low";
  }
  if (message.includes("network") || message.includes("fetch")) {
    return "medium";
  }
  if (message.includes("reference") || message.includes("undefined")) {
    return "high";
  }
  if (
    stack.includes("firestore") ||
    stack.includes("auth") ||
    stack.includes("payment")
  ) {
    return "critical";
  }
  if (error.retryCount && error.retryCount > 2) {
    return "high";
  }
  return "medium";
}
function sanitizeErrorData(data: any): Partial<ErrorReport> {
  return {
    message: String(data.message || "Unknown error").slice(0, 1000),
    stack: data.stack ? String(data.stack).slice(0, 5000) : undefined,
    componentStack: data.componentStack
      ? String(data.componentStack).slice(0, 3000)
      : undefined,
    errorId: String(data.errorId || "").slice(0, 100),
    url: String(data.url || "").slice(0, 500),
    userAgent: String(data.userAgent || "").slice(0, 500),
    timestamp: String(data.timestamp || new Date().toISOString()),
    retryCount: Math.min(Math.max(parseInt(data.retryCount) || 0, 0), 10),
    source: ["client-boundary", "unhandled-rejection", "manual"].includes(
      data.source
    )
      ? data.source
      : "manual",
  };
}
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    if (isRateLimited(clientIP)) {
      return NextResponse.json(
        { error: "Too many error reports" },
        { status: 429 }
      );
    }
    const contentType = request.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 }
      );
    }
    const rawData = await request.json().catch(() => null);
    if (!rawData) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const errorData = sanitizeErrorData(rawData);
    if (!errorData.message || !errorData.errorId) {
      return NextResponse.json(
        { error: "Missing required error data" },
        { status: 400 }
      );
    }
    const severity = categorizeError(errorData);
    const errorSource =
      request.headers.get("x-error-source") || errorData.source || "manual";
    const errorReport = {
      ...errorData,
      severity,
      source: errorSource,
      clientIP,
      timestamp: Timestamp.now(),
      environment: process.env.NODE_ENV || "unknown",
      resolved: false,
    };
    await db.collection("error_logs").add(errorReport);
    if (severity === "critical" || severity === "high") {
      await db.collection("error_alerts").add({
        ...errorReport,
        acknowledged: false,
        alertTime: Timestamp.now(),
      });
    }
    const isDuplicateError = await checkDuplicateError(
      errorData.message,
      errorData.stack
    );
    if (isDuplicateError) {
      await db
        .collection("error_logs")
        .where("message", "==", errorData.message)
        .where(
          "timestamp",
          ">=",
          Timestamp.fromDate(new Date(Date.now() - 3600000))
        )
        .get()
        .then((snapshot) => {
          if (!snapshot.empty) {
            const batch = db.batch();
            snapshot.docs.forEach((doc) => {
              batch.update(doc.ref, {
                duplicateCount: (doc.data().duplicateCount || 0) + 1,
              });
            });
            return batch.commit();
          }
        });
    }
    return NextResponse.json({
      success: true,
      errorId: errorData.errorId,
      severity,
      isDuplicate: isDuplicateError,
    });
  } catch (error: any) {
    console.error("Error logging failed:", error);
    return NextResponse.json(
      {
        error: "Failed to log error",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Logging service unavailable",
      },
      { status: 500 }
    );
  }
}
async function checkDuplicateError(
  message: string,
  stack?: string
): Promise<boolean> {
  try {
    const oneHourAgo = Timestamp.fromDate(new Date(Date.now() - 3600000));
    const queryRef = db
      .collection("error_logs")
      .where("message", "==", message)
      .where("timestamp", ">=", oneHourAgo)
      .limit(1);
    const snapshot = await queryRef.get();
    return !snapshot.empty;
  } catch (error) {
    console.error("Duplicate check failed:", error);
    return false;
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
    const severity = url.searchParams.get("severity");
    const resolved = url.searchParams.get("resolved");
    const buildQuery = () => {
      let query = db.collection("error_logs").orderBy("timestamp", "desc");
      if (severity && severity !== "all") {
        query = query.where("severity", "==", severity);
      }
      if (resolved === "true") {
        query = query.where("resolved", "==", true);
      } else if (resolved === "false") {
        query = query.where("resolved", "==", false);
      }
      return query.limit(limit);
    };
    let snapshot;
    try {
      snapshot = await buildQuery().get();
    } catch (queryError: any) {
      console.error("Firestore query error:", queryError);
      snapshot = await db
        .collection("error_logs")
        .orderBy("timestamp", "desc")
        .limit(limit)
        .get();
    }
    const errors = snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        message: data.message || "Unknown error",
        severity: data.severity || "medium",
        source: data.source || "unknown",
        url: data.url || "",
        timestamp:
          data.timestamp?.toDate?.()?.toISOString() || new Date().toISOString(),
        resolved: data.resolved || false,
        retryCount: data.retryCount || 0,
      };
    });
    let stats = {
      total24h: 0,
      critical24h: 0,
      high24h: 0,
      resolved24h: 0,
    };
    try {
      const statsSnapshot = await db
        .collection("error_logs")
        .where(
          "timestamp",
          ">=",
          Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000))
        )
        .get();
      stats = {
        total24h: statsSnapshot.size,
        critical24h: statsSnapshot.docs.filter(
          (doc) => doc.data().severity === "critical"
        ).length,
        high24h: statsSnapshot.docs.filter(
          (doc) => doc.data().severity === "high"
        ).length,
        resolved24h: statsSnapshot.docs.filter(
          (doc) => doc.data().resolved === true
        ).length,
      };
    } catch (statsError) {
      console.error("Stats query error:", statsError);
    }
    return NextResponse.json({
      errors,
      stats,
      pagination: {
        limit,
        hasMore: errors.length === limit,
      },
    });
  } catch (error: any) {
    console.error("Error fetch failed:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch errors",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Service error",
        stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
export async function PATCH(request: NextRequest) {
  try {
    if (!validateAdminAuth(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const requestData = await request.json().catch(() => null);
    if (!requestData) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const { errorId, resolved } = requestData;
    if (!errorId || typeof resolved !== "boolean") {
      return NextResponse.json(
        { error: "Invalid request data" },
        { status: 400 }
      );
    }
    await db
      .collection("error_logs")
      .doc(errorId)
      .update({
        resolved,
        resolvedAt: resolved ? Timestamp.now() : null,
      });
    return NextResponse.json({
      success: true,
      message: `Error ${resolved ? "resolved" : "reopened"}`,
    });
  } catch (error: any) {
    console.error("Error update failed:", error);
    return NextResponse.json(
      {
        error: "Failed to update error",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Update failed",
      },
      { status: 500 }
    );
  }
}