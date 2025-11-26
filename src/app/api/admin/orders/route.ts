import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { validateSessionFromCookie } from "../auth-utils";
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
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "127.0.0.1"
  );
}
async function validateAdminToken(request: NextRequest): Promise<boolean> {
  return validateSessionFromCookie(request);
}
export async function GET(request: NextRequest) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const deliveryMethod = url.searchParams.get("delivery");
    const contactMethod = url.searchParams.get("contact");
    const limit = Math.min(
      parseInt(url.searchParams.get("limit") || "100"),
      200
    );
    let ordersQuery = db.collection("orders");
    if (status && status !== "all") {
      ordersQuery = ordersQuery.where("status", "==", status) as any;
    }
    if (deliveryMethod && deliveryMethod !== "all") {
      ordersQuery = ordersQuery.where(
        "deliveryMethod",
        "==",
        deliveryMethod
      ) as any;
    }
    if (contactMethod && contactMethod !== "all") {
      ordersQuery = ordersQuery.where(
        "contactMethod",
        "==",
        contactMethod
      ) as any;
    }
    const ordersSnapshot = await ordersQuery
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    const orders = ordersSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        customerName: data.customerName || "",
        customerSurname: data.customerSurname || "",
        customerEmail: data.customerEmail || "",
        phone: data.phone || "",
        contactMethod: data.contactMethod || "",
        deliveryMethod: data.deliveryMethod || "",
        city: data.city || "",
        department: data.department || "",
        items: data.items || [],
        totalAmount: data.totalAmount || "0 ₴",
        status: data.status || "pending",
        createdAt: data.createdAt,
        clientIP: data.clientIP || null,
      };
    });
    const stats = {
      totalOrders: orders.length,
      pendingOrders: orders.filter((o) => o.status === "pending").length,
      processingOrders: orders.filter((o) => o.status === "processing").length,
      shippedOrders: orders.filter((o) => o.status === "shipped").length,
      deliveredOrders: orders.filter((o) => o.status === "delivered").length,
      cancelledOrders: orders.filter((o) => o.status === "cancelled").length,
    };
    return NextResponse.json({
      success: true,
      orders,
      stats,
    });
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 }
    );
  }
}