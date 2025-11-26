import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { validateUnsubscribeToken } from "../../../utils/secureTokens";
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
export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    const { token } = data;
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing token",
        },
        { status: 400 }
      );
    }
    const validation = validateUnsubscribeToken(token);
    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error || "Invalid token",
        },
        { status: 400 }
      );
    }
    const { tshirtId, userEmail, size } = validation.data!;
    try {
      const batch = db.batch();
      const notificationsSnapshot = await db
        .collection("stock_notifications")
        .where("tshirtId", "==", tshirtId)
        .where("userEmail", "==", userEmail)
        .where("active", "==", true)
        .get();
      notificationsSnapshot.docs.forEach((doc) => {
        batch.update(doc.ref, {
          active: false,
          unsubscribedAt: Timestamp.now(),
        });
      });
      await batch.commit();
      console.log(`Unsubscribed ${userEmail} from ${tshirtId} (${size})`);
      try {
        await db.collection("analytics_events").add({
          type: "stock_notification_unsubscribed",
          tshirtId,
          userEmail,
          size,
          timestamp: Timestamp.now(),
          tokenType: "secure",
        });
      } catch (error) {
        console.log("Could not log analytics event:", error);
      }
      return NextResponse.json({
        success: true,
        message: "Ви успішно відписались від сповіщень",
      });
    } catch (dbError) {
      console.error("Database error during unsubscribe:", dbError);
      return NextResponse.json({
        success: true,
        message: "Ваш запит на відписку оброблено",
      });
    }
  } catch (error) {
    console.error("Unsubscribe error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}
export async function GET() {
  return NextResponse.json({
    message: "Secure unsubscribe endpoint working",
    methods: ["POST"],
    security: "HMAC-SHA256 signed tokens",
  });
}