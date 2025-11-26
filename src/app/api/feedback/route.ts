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
interface FeedbackData {
  name: string;
  email: string;
  message: string;
  recaptchaToken: string;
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
async function verifyRecaptcha(token: string): Promise<boolean> {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY;
  if (!secretKey) {
    console.error("RECAPTCHA_SECRET_KEY not found in environment variables");
    return false;
  }
  try {
    const response = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: `secret=${secretKey}&response=${token}`,
      }
    );
    const data = await response.json();
    console.log("reCAPTCHA verification result:", data);
    return data.success === true;
  } catch (error) {
    console.error("Error verifying reCAPTCHA:", error);
    return false;
  }
}
function validateFeedbackInput(data: any): {
  isValid: boolean;
  error?: string;
} {
  if (
    !data.name ||
    typeof data.name !== "string" ||
    data.name.trim().length < 2 ||
    data.name.trim().length > 100
  ) {
    return {
      isValid: false,
      error: "Ім'я повинно містити від 2 до 100 символів",
    };
  }
  if (
    !data.email ||
    typeof data.email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  ) {
    return { isValid: false, error: "Неправильний формат електронної пошти" };
  }
  if (
    !data.message ||
    typeof data.message !== "string" ||
    data.message.trim().length < 10 ||
    data.message.trim().length > 1000
  ) {
    return {
      isValid: false,
      error: "Повідомлення повинно містити від 10 до 1000 символів",
    };
  }
  if (!data.recaptchaToken || typeof data.recaptchaToken !== "string") {
    return { isValid: false, error: "Потрібно пройти перевірку reCAPTCHA" };
  }
  return { isValid: true };
}
function sanitizeFeedbackData(data: any) {
  return {
    name: data.name.trim().slice(0, 100),
    email: data.email.trim().toLowerCase().slice(0, 254),
    message: data.message.trim().slice(0, 1000),
  };
}
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    const contentType = request.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 }
      );
    }
    let data: FeedbackData;
    try {
      data = await request.json();
    } catch (error) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    console.log("Feedback request received:", {
      hasName: !!data.name,
      hasEmail: !!data.email,
      hasMessage: !!data.message,
      hasRecaptcha: !!data.recaptchaToken,
      clientIP,
    });
    const validation = validateFeedbackInput(data);
    if (!validation.isValid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const recaptchaValid = await verifyRecaptcha(data.recaptchaToken);
    if (!recaptchaValid) {
      console.log("reCAPTCHA verification failed for IP:", clientIP);
      return NextResponse.json(
        { error: "Помилка перевірки reCAPTCHA. Спробуйте ще раз." },
        { status: 400 }
      );
    }
    const sanitizedData = sanitizeFeedbackData(data);
    const feedbackData = {
      ...sanitizedData,
      createdAt: new Date(),
      status: "new",
      clientIP,
      userAgent: request.headers.get("user-agent")?.slice(0, 500) || "",
      timestamp: Date.now(),
    };
    console.log("Saving feedback to Firestore...");
    const docRef = await db.collection("feedback").add(feedbackData);
    console.log("Feedback saved with ID:", docRef.id);
    return NextResponse.json(
      {
        success: true,
        message: "Дякуємо за ваш відгук! Ми розглянемо його найближчим часом.",
        id: docRef.id,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Feedback API error:", error);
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
        error: "Сталася помилка при відправці відгуку. Спробуйте пізніше.",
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
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Credentials": "true",
    },
  });
}