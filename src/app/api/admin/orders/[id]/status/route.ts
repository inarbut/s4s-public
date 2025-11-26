import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { validateSessionFromCookie, getClientIP } from "../../../auth-utils";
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
async function validateAdminToken(request: NextRequest): Promise<boolean> {
  return validateSessionFromCookie(request);
}
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      console.log("Unauthorized order status update attempt");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id: orderId } = await params;
    if (!orderId) {
      return NextResponse.json(
        { error: "Order ID is required" },
        { status: 400 }
      );
    }
    const data = await request.json();
    const { status } = data;
    const validStatuses = [
      "pending",
      "processing",
      "confirmed",
      "shipped",
      "delivered",
      "cancelled",
    ];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json(
        {
          error: "Invalid status. Must be one of: " + validStatuses.join(", "),
        },
        { status: 400 }
      );
    }
    const clientIP = getClientIP(request);
    console.log(
      `Updating order ${orderId} status to ${status} from IP: ${clientIP}`
    );
    const orderDoc = await db.collection("orders").doc(orderId).get();
    if (!orderDoc.exists) {
      console.log(`Order ${orderId} not found`);
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    await db.collection("orders").doc(orderId).update({
      status: status,
      updatedAt: new Date(),
      updatedBy: "admin",
      updatedFromIP: clientIP,
    });
    console.log(`Successfully updated order ${orderId} status to ${status}`);
    const updatedOrderDoc = await db.collection("orders").doc(orderId).get();
    const updatedOrderData = updatedOrderDoc.data();
    return NextResponse.json({
      success: true,
      message: "Order status updated successfully",
      order: {
        id: orderId,
        status: updatedOrderData?.status,
        updatedAt: updatedOrderData?.updatedAt,
      },
    });
  } catch (error) {
    console.error("Failed to update order status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}