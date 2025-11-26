import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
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
    console.error("Firebase initialization error:", error);
    initializeApp({ projectId: "s4s-kse" });
  }
}
const db = getFirestore();
const requestCounts = new Map<
  string,
  { count: number; resetTime: number; violations: number }
>();
const blockedIPs = new Set<string>();
const RATE_LIMIT = 2;
const RATE_LIMIT_WINDOW = 60000;
const MAX_VIOLATIONS = 3;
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
      violations: 0,
    });
    return false;
  }
  if (clientData.count >= RATE_LIMIT) {
    clientData.violations++;
    if (clientData.violations >= MAX_VIOLATIONS) {
      blockedIPs.add(clientIP);
    }
    return true;
  }
  clientData.count++;
  return false;
}
function validateOrderInput(data: any): { isValid: boolean; error?: string } {
  const required = [
    "items",
    "customerName",
    "customerSurname",
    "customerEmail",
    "phone",
    "contactMethod",
    "deliveryMethod",
    "totalAmount",
  ];
  for (const field of required) {
    if (!data[field]) return { isValid: false, error: `Missing ${field}` };
  }
  if (
    typeof data.customerName !== "string" ||
    data.customerName.length < 1 ||
    data.customerName.length > 100
  ) {
    return { isValid: false, error: "Invalid customer name" };
  }
  if (
    typeof data.customerSurname !== "string" ||
    data.customerSurname.length < 1 ||
    data.customerSurname.length > 100
  ) {
    return { isValid: false, error: "Invalid customer surname" };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customerEmail)) {
    return { isValid: false, error: "Invalid email format" };
  }
  if (!/^\+\d{1,4}\d{7,15}$/.test(data.phone)) {
    return { isValid: false, error: "Invalid phone format" };
  }
  if (!["telegram", "Whatsapp"].includes(data.contactMethod)) {
    return { isValid: false, error: "Invalid contact method" };
  }
  if (
    !Array.isArray(data.items) ||
    data.items.length === 0 ||
    data.items.length > 20
  ) {
    return { isValid: false, error: "Invalid items array" };
  }
  for (const item of data.items) {
    if (!item.name || !item.size || !item.price || !item.quantity) {
      return { isValid: false, error: "Invalid item structure" };
    }
    if (typeof item.name !== "string" || item.name.length > 200) {
      return { isValid: false, error: "Invalid item name" };
    }
    if (!["XS", "S", "M", "L", "XL"].includes(item.size)) {
      return { isValid: false, error: "Invalid item size" };
    }
    if (
      typeof item.quantity !== "number" ||
      item.quantity < 1 ||
      item.quantity > 10
    ) {
      return { isValid: false, error: "Invalid item quantity" };
    }
  }
  if (
    typeof data.totalAmount !== "string" ||
    !/^\d+\s*₴$/.test(data.totalAmount)
  ) {
    return { isValid: false, error: "Invalid total amount format" };
  }
  const totalValue = parseInt(data.totalAmount.replace(/[^\d]/g, ""));
  if (totalValue < 0 || totalValue > 100000) {
    return { isValid: false, error: "Invalid total amount value" };
  }
  return { isValid: true };
}
function sanitizeOrderData(data: any) {
  return {
    items: data.items.slice(0, 20).map((item: any) => ({
      name: item.name.trim().slice(0, 200),
      size: item.size,
      price: String(item.price).slice(0, 50),
      quantity: Math.min(Math.max(parseInt(item.quantity) || 1, 1), 10),
      image: item.image ? String(item.image).slice(0, 500) : "",
    })),
    customerName: data.customerName.trim().slice(0, 100),
    customerSurname: data.customerSurname.trim().slice(0, 100),
    customerEmail: data.customerEmail.trim().toLowerCase().slice(0, 254),
    phone: data.phone.trim(),
    contactMethod: data.contactMethod,
    deliveryMethod: data.deliveryMethod.slice(0, 100),
    city: data.city ? data.city.slice(0, 100) : "",
    department: data.department ? data.department.slice(0, 200) : "",
    totalAmount: data.totalAmount.slice(0, 50),
  };
}
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    if (blockedIPs.has(clientIP)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (isRateLimited(clientIP)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const contentType = request.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 }
      );
    }
    let data;
    try {
      data = await request.json();
    } catch (error) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const validation = validateOrderInput(data);
    if (!validation.isValid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const sanitizedData = sanitizeOrderData(data);
    const {
      items,
      customerName,
      customerSurname,
      customerEmail,
      phone,
      contactMethod,
      deliveryMethod,
      city,
      department,
      totalAmount,
    } = sanitizedData;
    const tshirtNames = items.map((item: any) => item.name);
    if (tshirtNames.length === 0) {
      return NextResponse.json(
        { error: "No items to process" },
        { status: 400 }
      );
    }
    const tshirtsQuery = await db
      .collection("tshirts")
      .where("name", "in", tshirtNames.slice(0, 10))
      .get();
    const tshirtDocs = new Map();
    tshirtsQuery.forEach((doc) => {
      const docData = doc.data();
      tshirtDocs.set(docData.name, { id: doc.id, ...docData });
    });
    const result = await db.runTransaction(async (transaction) => {
      const inventoryChecks = [];
      const outOfStockItems = [];
      for (const item of items) {
        const tshirtDoc = tshirtDocs.get(item.name);
        if (!tshirtDoc) {
          outOfStockItems.push(
            `${item.name} (${item.size}) - Product not found`
          );
          continue;
        }
        const tshirtRef = db.collection("tshirts").doc(tshirtDoc.id);
        const tshirtSnapshot = await transaction.get(tshirtRef);
        if (!tshirtSnapshot.exists) {
          outOfStockItems.push(
            `${item.name} (${item.size}) - Product not found`
          );
          continue;
        }
        const currentData = tshirtSnapshot.data()!;
        const currentStock = currentData.inventory?.[item.size] || 0;
        const requestedQuantity = item.quantity || 1;
        if (currentStock < requestedQuantity) {
          outOfStockItems.push(
            `${item.name} (${item.size}) - Only ${currentStock} left`
          );
        } else {
          inventoryChecks.push({
            tshirtRef,
            tshirt: currentData,
            size: item.size,
            quantity: requestedQuantity,
            newStock: currentStock - requestedQuantity,
          });
        }
      }
      if (outOfStockItems.length > 0) {
        throw new Error("OUT_OF_STOCK:" + outOfStockItems.join("\n"));
      }
      for (const check of inventoryChecks) {
        const updatedInventory = { ...check.tshirt.inventory };
        updatedInventory[check.size] = check.newStock;
        transaction.update(check.tshirtRef, { inventory: updatedInventory });
      }
      const orderData = {
        items: items.map((item: any) => ({
          name: item.name,
          size: item.size,
          price: item.price,
          quantity: item.quantity,
          image: item.image || "",
        })),
        customerName,
        customerSurname,
        customerEmail,
        phone,
        contactMethod,
        deliveryMethod,
        ...(city && { city }),
        ...(department && { department }),
        totalAmount,
        createdAt: new Date(),
        status: "pending",
        clientIP,
        userAgent: request.headers.get("user-agent")?.slice(0, 500) || "",
        timestamp: Date.now(),
      };
      const orderRef = db.collection("orders").doc();
      transaction.set(orderRef, orderData);
      return { orderId: orderRef.id, success: true };
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Order processing error:", error);
    if (error.message?.includes("OUT_OF_STOCK:")) {
      const outOfStockMessage = error.message.replace("OUT_OF_STOCK:", "");
      return NextResponse.json(
        {
          error: "Items out of stock",
          outOfStockItems: outOfStockMessage,
        },
        { status: 409 }
      );
    }
    if (
      error.code === "permission-denied" ||
      error.code === "unauthenticated"
    ) {
      return NextResponse.json(
        {
          error: "Database access denied",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : "Access error",
        },
        { status: 403 }
      );
    }
    if (error.code === "unavailable" || error.code === "deadline-exceeded") {
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : "Service error",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        error: "Failed to process order",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Server error",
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