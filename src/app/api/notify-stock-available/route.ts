import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { validateSessionFromCookie } from "../admin/auth-utils";
import nodemailer from "nodemailer";
import { createSecureUnsubscribeToken } from "../../../utils/secureTokens";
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
async function ensureEmailSystemSetup() {
  try {
    const emailSystemRef = db.collection("system").doc("email_notifications");
    const emailSystemDoc = await emailSystemRef.get();
    if (!emailSystemDoc.exists) {
      await emailSystemRef.set({
        initialized: true,
        version: "1.0.0",
        createdAt: Timestamp.now(),
        settings: {
          enabled: true,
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
      console.log("Email notification system initialized");
    }
    return true;
  } catch (error) {
    console.error("Failed to initialize email system:", error);
    return false;
  }
}
async function createEmailTransporter() {
  const SMTP_HOST = process.env.SMTP_HOST;
  const SMTP_PORT = process.env.SMTP_PORT;
  const SMTP_USER = process.env.SMTP_USER;
  const SMTP_PASS = process.env.SMTP_PASS;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error("Email configuration missing");
  }
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: parseInt(SMTP_PORT),
    secure: parseInt(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });
}
async function validateAdminToken(request: NextRequest): Promise<boolean> {
  return validateSessionFromCookie(request);
}
async function sendStockNotificationEmail(
  userEmail: string,
  tshirtName: string,
  size: string,
  tshirtId: string,
  tshirtImage?: string
): Promise<boolean> {
  try {
    const transporter = await createEmailTransporter();
    const unsubscribeToken = createSecureUnsubscribeToken(
      tshirtId,
      size,
      userEmail
    );
    const unsubscribeUrl = `https://s4s-merch.com/unsubscribe?token=${unsubscribeToken}`;
    const productUrl = `https://s4s-merch.com/catalog`;
    const mailOptions = {
      from: `"S4S Merch" <${process.env.SMTP_USER}>`,
      to: userEmail,
      subject: "🎉 Товар знову в наявності! - S4S Merch",
      html: `
        <!DOCTYPE html>
        <html lang="uk">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Товар в наявності</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f3f4f6;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);">
            
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 40px 30px; text-align: center;">
              <img src="https://s4s-merch.com/logo.jpg" alt="S4S Logo" style="width: 80px; height: 80px; border-radius: 50%; margin-bottom: 20px; border: 4px solid white;">
              <h1 style="color: white; margin: 0; font-size: 28px; font-weight: bold;">Товар знову в наявності!</h1>
            </div>
            
            <!-- Content -->
            <div style="padding: 40px 30px;">
              <div style="text-align: center; margin-bottom: 30px;">
                <h2 style="color: #1f2937; margin: 0 0 10px 0; font-size: 24px;">${tshirtName}</h2>
                ${
                  size !== "будь-який розмір"
                    ? `<p style="color: #6b7280; font-size: 18px; margin: 0;">Розмір: <strong>${size}</strong></p>`
                    : '<p style="color: #6b7280; font-size: 18px; margin: 0;">Всі розміри доступні!</p>'
                }
              </div>
              
              ${
                tshirtImage
                  ? `
                <div style="text-align: center; margin-bottom: 30px;">
                  <img src="${tshirtImage}" alt="${tshirtName}" style="max-width: 200px; height: auto; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);">
                </div>
              `
                  : ""
              }
              
              <div style="background-color: #f9fafb; border-left: 4px solid #3b82f6; padding: 20px; margin-bottom: 30px; border-radius: 0 8px 8px 0;">
                <p style="color: #374151; margin: 0; font-size: 16px; line-height: 1.6;">
                  🎉 Чудові новини! Товар <strong>"${tshirtName}"</strong>${
        size !== "будь-який розмір" ? ` розміру <strong>${size}</strong>` : ""
      }, на який ви підписались, знову доступний для замовлення!
                </p>
              </div>
              
              <div style="text-align: center; margin-bottom: 30px;">
                <a href="${productUrl}" style="display: inline-block; background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); color: white; text-decoration: none; padding: 15px 30px; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);">
                  🛒 Замовити зараз
                </a>
              </div>
              
              <!-- Footer -->
              <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; margin-top: 30px;">
                <p style="color: #6b7280; font-size: 14px; text-align: center; margin: 0 0 10px 0;">
                  Поспішайте! Кількість товару обмежена.
                </p>
                <p style="color: #6b7280; font-size: 12px; text-align: center; margin: 0;">
                  Якщо ви більше не хочете отримувати такі сповіщення, 
                  <a href="${unsubscribeUrl}" style="color: #3b82f6; text-decoration: none;">відпишіться тут</a>.
                </p>
              </div>
            </div>
            
            <!-- Bottom -->
            <div style="background-color: #f9fafb; padding: 20px 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="color: #6b7280; font-size: 12px; margin: 0;">
                © 2025 S4S Merch. Всі права захищені.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    };
    await transporter.sendMail(mailOptions);
    console.log(
      `Stock notification email sent to ${userEmail} for ${tshirtName} (${size})`
    );
    return true;
  } catch (error) {
    console.error("Failed to send stock notification email:", error);
    return false;
  }
}
export async function POST(request: NextRequest) {
  try {
    await ensureEmailSystemSetup();
    const isValid = await validateAdminToken(request);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const data = await request.json();
    const { tshirtId, inventory } = data;
    if (!tshirtId || !inventory) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }
    const tshirtDoc = await db.collection("tshirts").doc(tshirtId).get();
    if (!tshirtDoc.exists) {
      return NextResponse.json({ error: "T-shirt not found" }, { status: 404 });
    }
    const tshirtData = tshirtDoc.data();
    const tshirtName = tshirtData?.name || "Unnamed T-shirt";
    const tshirtImage =
      tshirtData?.images?.[tshirtData?.previewImageIndex || 0];
    const sizesWithNewStock = [];
    for (const [size, quantity] of Object.entries(inventory)) {
      if (typeof quantity === "number" && quantity > 0) {
        sizesWithNewStock.push(size);
      }
    }
    if (sizesWithNewStock.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No new stock to notify about",
        notificationsSent: 0,
      });
    }
    let totalNotificationsSent = 0;
    const emailPromises = [];
    const anyNotificationsSnapshot = await db
      .collection("stock_notifications")
      .where("tshirtId", "==", tshirtId)
      .where("size", "==", "ANY")
      .where("active", "==", true)
      .get();
    if (sizesWithNewStock.length > 0) {
      for (const doc of anyNotificationsSnapshot.docs) {
        const notificationData = doc.data();
        const userEmail = notificationData.userEmail;
        emailPromises.push(
          sendStockNotificationEmail(
            userEmail,
            tshirtName,
            "будь-який розмір",
            tshirtId,
            tshirtImage
          )
            .then((success) => {
              if (success) {
                totalNotificationsSent++;
                return db.collection("stock_notifications").doc(doc.id).update({
                  notifiedAt: Timestamp.now(),
                  active: false,
                });
              }
            })
            .catch((error) => {
              console.error(
                `Failed to send notification to ${userEmail}:`,
                error
              );
            })
        );
      }
    }
    for (const size of sizesWithNewStock) {
      const notificationsSnapshot = await db
        .collection("stock_notifications")
        .where("tshirtId", "==", tshirtId)
        .where("size", "==", size)
        .where("active", "==", true)
        .get();
      for (const doc of notificationsSnapshot.docs) {
        const notificationData = doc.data();
        const userEmail = notificationData.userEmail;
        emailPromises.push(
          sendStockNotificationEmail(
            userEmail,
            tshirtName,
            size,
            tshirtId,
            tshirtImage
          )
            .then((success) => {
              if (success) {
                totalNotificationsSent++;
                return db.collection("stock_notifications").doc(doc.id).update({
                  notifiedAt: Timestamp.now(),
                  active: false,
                });
              }
            })
            .catch((error) => {
              console.error(
                `Failed to send notification to ${userEmail}:`,
                error
              );
            })
        );
      }
    }
    await Promise.all(emailPromises);
    try {
      await db.collection("analytics_events").add({
        type: "stock_notifications_sent",
        tshirtId,
        tshirtName,
        notificationsSent: totalNotificationsSent,
        sizesUpdated: sizesWithNewStock,
        timestamp: Timestamp.now(),
      });
      const emailSystemRef = db.collection("system").doc("email_notifications");
      await emailSystemRef.update({
        "stats.totalSent":
          totalNotificationsSent > 0
            ? FieldValue.increment(totalNotificationsSent)
            : FieldValue.increment(0),
        "stats.lastSent": totalNotificationsSent > 0 ? Timestamp.now() : null,
      });
    } catch (error) {
      console.log("Could not update analytics/stats:", error);
    }
    return NextResponse.json({
      success: true,
      message: `Stock notifications sent successfully`,
      notificationsSent: totalNotificationsSent,
      sizesUpdated: sizesWithNewStock,
    });
  } catch (error) {
    console.error("Stock notification service error:", error);
    try {
      await db.collection("error_logs").add({
        type: "email_notification_error",
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: Timestamp.now(),
      });
      const emailSystemRef = db.collection("system").doc("email_notifications");
      await emailSystemRef.update({
        "stats.totalFailed": FieldValue.increment(1),
      });
    } catch (logError) {
      console.log("Could not log error:", logError);
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}