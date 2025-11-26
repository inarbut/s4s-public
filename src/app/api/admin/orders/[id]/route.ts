import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { validateSessionFromCookie } from "../../auth-utils";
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
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;
    if (!id) {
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
      "shipped",
      "delivered",
      "cancelled",
    ];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json(
        {
          error:
            "Invalid status. Must be one of: pending, processing, shipped, delivered, cancelled",
        },
        { status: 400 }
      );
    }
    const orderRef = db.collection("orders").doc(id);
    const orderDoc = await orderRef.get();
    if (!orderDoc.exists) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const currentOrder = orderDoc.data();
    const previousStatus = currentOrder?.status || "pending";
    await orderRef.update({
      status,
      statusUpdatedAt: new Date(),
      previousStatus,
    });
    if (
      status === "cancelled" &&
      previousStatus !== "cancelled" &&
      currentOrder?.items
    ) {
      try {
        await db.runTransaction(async (transaction) => {
          for (const item of currentOrder.items || []) {
            const tshirtQuery = await db
              .collection("tshirts")
              .where("name", "==", item.name)
              .limit(1)
              .get();
            if (!tshirtQuery.empty) {
              const tshirtDoc = tshirtQuery.docs[0];
              const tshirtRef = db.collection("tshirts").doc(tshirtDoc.id);
              const tshirtData = tshirtDoc.data();
              if (tshirtData.inventory) {
                const currentInventory = tshirtData.inventory;
                const updatedInventory = { ...currentInventory };
                const currentStock = updatedInventory[item.size] || 0;
                const quantityToRestore = item.quantity || 1;
                updatedInventory[item.size] = currentStock + quantityToRestore;
                transaction.update(tshirtRef, { inventory: updatedInventory });
              }
            }
          }
        });
      } catch (inventoryError) {
        console.error("Failed to restore inventory:", inventoryError);
      }
    }
    return NextResponse.json({
      success: true,
      message: `Order status updated to ${status}`,
      previousStatus,
      newStatus: status,
    });
  } catch (error) {
    console.error("Failed to update order status:", error);
    return NextResponse.json(
      { error: "Failed to update order status" },
      { status: 500 }
    );
  }
}
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!id) {
      return NextResponse.json(
        { error: "Order ID is required" },
        { status: 400 }
      );
    }
    const orderRef = db.collection("orders").doc(id);
    const orderDoc = await orderRef.get();
    if (!orderDoc.exists) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const orderData = orderDoc.data();
    if (orderData?.items && orderData.status !== "cancelled") {
      try {
        await db.runTransaction(async (transaction) => {
          for (const item of orderData.items || []) {
            const tshirtQuery = await db
              .collection("tshirts")
              .where("name", "==", item.name)
              .limit(1)
              .get();
            if (!tshirtQuery.empty) {
              const tshirtDoc = tshirtQuery.docs[0];
              const tshirtRef = db.collection("tshirts").doc(tshirtDoc.id);
              const tshirtData = tshirtDoc.data();
              if (tshirtData.inventory) {
                const currentInventory = tshirtData.inventory;
                const updatedInventory = { ...currentInventory };
                const currentStock = updatedInventory[item.size] || 0;
                const quantityToRestore = item.quantity || 1;
                updatedInventory[item.size] = currentStock + quantityToRestore;
                transaction.update(tshirtRef, { inventory: updatedInventory });
              }
            }
          }
        });
      } catch (inventoryError) {
        console.error("Failed to restore inventory:", inventoryError);
      }
    }
    await orderRef.delete();
    return NextResponse.json({
      success: true,
      message: "Order deleted successfully and inventory restored",
    });
  } catch (error) {
    console.error("Failed to delete order:", error);
    return NextResponse.json(
      { error: "Failed to delete order" },
      { status: 500 }
    );
  }
}