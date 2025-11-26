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
async function initializeCompleteDatabase() {
  const initResults = [];
  try {
    const systemDocRef = db.collection("system").doc("database");
    const systemDoc = await systemDocRef.get();
    if (!systemDoc.exists) {
      await systemDocRef.set({
        initialized: true,
        version: "1.0.0",
        createdAt: Timestamp.now(),
        lastUpdated: Timestamp.now(),
        features: {
          stockNotifications: true,
          emailSystem: true,
          analytics: true,
          errorLogging: true,
        },
      });
      initResults.push("✅ System configuration created");
    } else {
      initResults.push("ℹ️ System configuration already exists");
    }
    const stockSystemRef = db.collection("system").doc("stock_notifications");
    const stockSystemDoc = await stockSystemRef.get();
    if (!stockSystemDoc.exists) {
      await stockSystemRef.set({
        initialized: true,
        version: "1.0.0",
        createdAt: Timestamp.now(),
        settings: {
          enabled: true,
          maxNotificationsPerUser: 10,
          maxNotificationsPerTshirt: 100,
          cleanupOldNotifications: true,
          cleanupAfterDays: 30,
        },
        stats: {
          totalNotifications: 0,
          activeNotifications: 0,
          totalSent: 0,
        },
      });
      initResults.push("✅ Stock notifications system initialized");
    } else {
      initResults.push("ℹ️ Stock notifications system already exists");
    }
    const emailSystemRef = db.collection("system").doc("email_notifications");
    const emailSystemDoc = await emailSystemRef.get();
    if (!emailSystemDoc.exists) {
      await emailSystemRef.set({
        initialized: true,
        version: "1.0.0",
        createdAt: Timestamp.now(),
        settings: {
          enabled: !!process.env.SMTP_HOST,
          fromEmail: process.env.SMTP_USER || "noreply@s4s-merch.com",
          fromName: "S4S Merch",
          maxBatchSize: 50,
          retryAttempts: 3,
        },
        stats: {
          totalSent: 0,
          totalFailed: 0,
          lastSent: null,
        },
      });
      initResults.push("✅ Email notification system initialized");
    } else {
      initResults.push("ℹ️ Email notification system already exists");
    }
    const stockNotificationsRef = db.collection("stock_notifications");
    const analyticsRef = db.collection("analytics_events");
    const errorLogsRef = db.collection("error_logs");
    const structureDoc = {
      _type: "structure_example",
      _note: "This document shows the expected structure for this collection",
      createdAt: Timestamp.now(),
    };
    try {
      await stockNotificationsRef.doc("_structure").set({
        ...structureDoc,
        example: {
          tshirtId: "string - Reference to t-shirt document ID",
          userEmail: "string - User email address",
          userId: "string - Firebase Auth UID",
          size: "string - Size preference (ANY, XS, S, M, L, XL)",
          active: "boolean - Is notification active",
          createdAt: "timestamp - When created",
          notifiedAt: "timestamp|null - When email was sent",
          unsubscribedAt: "timestamp|null - When user unsubscribed",
          ip: "string - IP address for security",
          metadata: {
            tshirtName: "string - T-shirt name for quick access",
            userAgent: "string - Browser info",
            createdFromPage: "string - Which page created the notification",
          },
        },
      });
      initResults.push("✅ Stock notifications collection structure created");
    } catch (error) {
      initResults.push("⚠️ Stock notifications structure already exists");
    }
    try {
      await analyticsRef.doc("_structure").set({
        ...structureDoc,
        example: {
          type: "string - Event type (stock_notification_created, etc.)",
          timestamp: "timestamp - When event occurred",
          tshirtId: "string|null - Related t-shirt ID",
          userEmail: "string|null - Related user email",
          data: "object - Event-specific data",
        },
      });
      initResults.push("✅ Analytics collection structure created");
    } catch (error) {
      initResults.push("⚠️ Analytics structure already exists");
    }
    try {
      await errorLogsRef.doc("_structure").set({
        ...structureDoc,
        example: {
          type: "string - Error type",
          error: "string - Error message",
          timestamp: "timestamp - When error occurred",
          ip: "string - User IP",
          userAgent: "string - Browser info",
          stack: "string|null - Error stack trace",
        },
      });
      initResults.push("✅ Error logs collection structure created");
    } catch (error) {
      initResults.push("⚠️ Error logs structure already exists");
    }
    const configRef = db.collection("config").doc("stock_notifications");
    const configDoc = await configRef.get();
    if (!configDoc.exists) {
      await configRef.set({
        enabled: true,
        rateLimits: {
          requestsPerMinute: 5,
          requestsPerHour: 50,
        },
        emailSettings: {
          unsubscribeTokenExpiryDays: 30,
          notificationDelayMinutes: 0,
        },
        securitySettings: {
          logFailedAttempts: true,
          blockSuspiciousIPs: false,
          requireUserAuthentication: true,
        },
        createdAt: Timestamp.now(),
        lastUpdated: Timestamp.now(),
      });
      initResults.push("✅ Stock notifications configuration created");
    } else {
      initResults.push("ℹ️ Stock notifications configuration already exists");
    }
    const testWrite = await db.collection("_test").doc("connection").set({
      test: true,
      timestamp: Timestamp.now(),
    });
    await db.collection("_test").doc("connection").delete();
    initResults.push("✅ Database write/read access confirmed");
    return {
      success: true,
      message: "Database initialized successfully",
      results: initResults,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Database initialization error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      results: initResults,
      timestamp: new Date().toISOString(),
    };
  }
}
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const adminSecret = process.env.ADMIN_SECRET || "fallback-admin-secret";
    if (authHeader !== `Bearer ${adminSecret}`) {
      return NextResponse.json(
        {
          error: "Unauthorized - use Authorization: Bearer <ADMIN_SECRET>",
        },
        { status: 401 }
      );
    }
    const result = await initializeCompleteDatabase();
    return NextResponse.json(result, {
      status: result.success ? 200 : 500,
    });
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to initialize database",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
export async function GET() {
  try {
    const systemDoc = await db.collection("system").doc("database").get();
    return NextResponse.json({
      status: "ok",
      initialized: systemDoc.exists,
      timestamp: new Date().toISOString(),
      message: systemDoc.exists
        ? "Database is initialized and ready"
        : "Database needs initialization - send POST request",
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}