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
export async function PUT(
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
        { error: "T-shirt ID is required" },
        { status: 400 }
      );
    }
    const data = await request.json();
    const {
      name,
      description,
      price,
      category,
      images,
      inventory,
      previewImageIndex,
    } = data;
    if (!name || !description || !price || !category || !inventory) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }
    const tshirtRef = db.collection("tshirts").doc(id);
    const tshirtDoc = await tshirtRef.get();
    if (!tshirtDoc.exists) {
      return NextResponse.json({ error: "T-shirt not found" }, { status: 404 });
    }
    const updateData: any = {
      name: name.trim().slice(0, 200),
      description: description.trim().slice(0, 1000),
      price: price.trim().slice(0, 50),
      category,
      inventory: {
        XS: Math.max(0, parseInt(inventory.XS) || 0),
        S: Math.max(0, parseInt(inventory.S) || 0),
        M: Math.max(0, parseInt(inventory.M) || 0),
        L: Math.max(0, parseInt(inventory.L) || 0),
        XL: Math.max(0, parseInt(inventory.XL) || 0),
      },
    };
    if (images && Array.isArray(images) && images.length > 0) {
      updateData.images = images.slice(0, 10);
    }
    if (previewImageIndex !== undefined) {
      const currentData = tshirtDoc.data();
      const currentImages = currentData?.images || [];
      const previewIndex = parseInt(previewImageIndex);
      if (
        !isNaN(previewIndex) &&
        previewIndex >= 0 &&
        previewIndex < currentImages.length
      ) {
        updateData.previewImageIndex = previewIndex;
      } else {
        updateData.previewImageIndex = 0;
      }
    }
    await tshirtRef.update(updateData);
    return NextResponse.json({
      success: true,
      message: "T-shirt updated successfully",
    });
  } catch (error) {
    console.error("Failed to update tshirt:", error);
    return NextResponse.json(
      { error: "Failed to update tshirt" },
      { status: 500 }
    );
  }
}
export async function DELETE(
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
        { error: "T-shirt ID is required" },
        { status: 400 }
      );
    }
    const tshirtRef = db.collection("tshirts").doc(id);
    const tshirtDoc = await tshirtRef.get();
    if (!tshirtDoc.exists) {
      return NextResponse.json({ error: "T-shirt not found" }, { status: 404 });
    }
    await tshirtRef.delete();
    return NextResponse.json({
      success: true,
      message: "T-shirt deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete tshirt:", error);
    return NextResponse.json(
      { error: "Failed to delete tshirt" },
      { status: 500 }
    );
  }
}