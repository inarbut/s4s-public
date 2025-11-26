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
    const feedbackSnapshot = await db
      .collection("feedback")
      .orderBy("createdAt", "desc")
      .get();
    const feedback = feedbackSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name || "Anonymous",
        email: data.email || "No email",
        message: data.message || "No message",
        status: data.status || "new",
        createdAt: data.createdAt,
        clientIP: data.clientIP || null,
        userAgent: data.userAgent || null,
      };
    });
    return NextResponse.json({
      success: true,
      feedback,
    });
  } catch (error) {
    console.error("Failed to fetch feedback:", error);
    return NextResponse.json(
      { error: "Failed to fetch feedback" },
      { status: 500 }
    );
  }
}
export async function PATCH(request: NextRequest) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const feedbackId = url.searchParams.get("id");
    if (!feedbackId) {
      return NextResponse.json(
        { error: "Feedback ID is required" },
        { status: 400 }
      );
    }
    const data = await request.json();
    const { status } = data;
    if (!status || !["new", "read", "replied"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid status. Must be: new, read, or replied" },
        { status: 400 }
      );
    }
    const feedbackRef = db.collection("feedback").doc(feedbackId);
    const feedbackDoc = await feedbackRef.get();
    if (!feedbackDoc.exists) {
      return NextResponse.json(
        { error: "Feedback not found" },
        { status: 404 }
      );
    }
    await feedbackRef.update({
      status,
      statusUpdatedAt: new Date(),
    });
    return NextResponse.json({
      success: true,
      message: "Feedback status updated successfully",
    });
  } catch (error) {
    console.error("Failed to update feedback status:", error);
    return NextResponse.json(
      { error: "Failed to update feedback status" },
      { status: 500 }
    );
  }
}
export async function DELETE(request: NextRequest) {
  try {
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const feedbackId = url.searchParams.get("id");
    if (!feedbackId) {
      return NextResponse.json(
        { error: "Feedback ID is required" },
        { status: 400 }
      );
    }
    const feedbackRef = db.collection("feedback").doc(feedbackId);
    const feedbackDoc = await feedbackRef.get();
    if (!feedbackDoc.exists) {
      return NextResponse.json(
        { error: "Feedback not found" },
        { status: 404 }
      );
    }
    await feedbackRef.delete();
    return NextResponse.json({
      success: true,
      message: "Feedback deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete feedback:", error);
    return NextResponse.json(
      { error: "Failed to delete feedback" },
      { status: 500 }
    );
  }
}