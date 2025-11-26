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
function validateTshirtData(data: any): { isValid: boolean; error?: string } {
  if (!data) {
    return { isValid: false, error: "No data provided" };
  }
  const { name, description, price, category, inventory, images } = data;
  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return { isValid: false, error: "Name must be at least 2 characters" };
  }
  if (
    !description ||
    typeof description !== "string" ||
    description.trim().length < 5
  ) {
    return {
      isValid: false,
      error: "Description must be at least 5 characters",
    };
  }
  if (!price || typeof price !== "string" || price.trim().length === 0) {
    return { isValid: false, error: "Price is required" };
  }
  if (!category || typeof category !== "string") {
    return { isValid: false, error: "Category is required" };
  }
  if (!inventory || typeof inventory !== "object") {
    return { isValid: false, error: "Inventory is required" };
  }
  const requiredSizes = ["XS", "S", "M", "L", "XL"];
  for (const size of requiredSizes) {
    if (
      !(size in inventory) ||
      typeof inventory[size] !== "number" ||
      inventory[size] < 0
    ) {
      return { isValid: false, error: `Invalid inventory for size ${size}` };
    }
  }
  if (!Array.isArray(images) || images.length === 0) {
    return { isValid: false, error: "At least one image is required" };
  }
  if (data.previewImageIndex !== undefined) {
    const previewIndex = parseInt(data.previewImageIndex);
    if (
      isNaN(previewIndex) ||
      previewIndex < 0 ||
      previewIndex >= images.length
    ) {
      return { isValid: false, error: "Invalid preview image index" };
    }
  }
  return { isValid: true };
}
export async function GET(request: NextRequest) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.log("Fetching all t-shirts for admin");
    const tshirtsSnapshot = await db
      .collection("tshirts")
      .orderBy("createdAt", "desc")
      .get();
    const tshirts = tshirtsSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name || "",
        description: data.description || "",
        price: data.price || "",
        category: data.category || "",
        images: data.images || [],
        previewImageIndex: data.previewImageIndex || 0,
        inventory: data.inventory || { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
        createdAt: data.createdAt,
      };
    });
    console.log(`Fetched ${tshirts.length} t-shirts`);
    return NextResponse.json({
      success: true,
      tshirts,
    });
  } catch (error) {
    console.error("Failed to fetch t-shirts:", error);
    return NextResponse.json(
      { error: "Failed to fetch t-shirts" },
      { status: 500 }
    );
  }
}
export async function POST(request: NextRequest) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const clientIP = getClientIP(request);
    console.log(`Creating new t-shirt from IP: ${clientIP}`);
    const data = await request.json();
    console.log("T-shirt data received:", {
      ...data,
      images: `${data.images?.length || 0} images`,
    });
    const validation = validateTshirtData(data);
    if (!validation.isValid) {
      console.log("Validation failed:", validation.error);
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const tshirtData = {
      name: data.name.trim(),
      description: data.description.trim(),
      price: data.price.trim(),
      category: data.category,
      inventory: data.inventory,
      images: data.images,
      previewImageIndex: data.previewImageIndex || 0,
      featured: false,
      inStock: true,
      createdAt: new Date(),
      createdBy: "admin",
      createdFromIP: clientIP,
    };
    console.log("Creating t-shirt document...");
    const docRef = await db.collection("tshirts").add(tshirtData);
    console.log(`T-shirt created successfully with ID: ${docRef.id}`);
    return NextResponse.json({
      success: true,
      message: "T-shirt created successfully",
      id: docRef.id,
      tshirt: {
        id: docRef.id,
        ...tshirtData,
      },
    });
  } catch (error) {
    console.error("Failed to create t-shirt:", error);
    return NextResponse.json(
      { error: "Failed to create t-shirt" },
      { status: 500 }
    );
  }
}