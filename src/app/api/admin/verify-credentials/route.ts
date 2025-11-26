import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { randomBytes, createHmac, createHash } from "crypto";
import {
  setVerificationDataCookie,
  getClientIP,
  validateUserCredentials,
} from "../auth-utils";
const rateLimits = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 3;
const RATE_LIMIT_WINDOW = 300000;
const CODE_EXPIRY = 600000;
const API_SECRET =
  process.env.API_SECRET || "default-dev-secret-do-not-use-in-prod";
function isRateLimited(clientIP: string): boolean {
  const now = Date.now();
  const clientData = rateLimits.get(clientIP);
  if (!clientData || now > clientData.resetTime) {
    rateLimits.set(clientIP, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return false;
  }
  if (clientData.count >= RATE_LIMIT) {
    return true;
  }
  clientData.count++;
  return false;
}
function validateAPISignature(
  payload: string,
  timestamp: number,
  signature: string
): boolean {
  if (!signature || !timestamp) return false;
  const now = Date.now();
  if (Math.abs(now - timestamp) > 300000) return false;
  const data = `${timestamp}:${payload}`;
  const expectedSignature = createHmac("sha256", API_SECRET)
    .update(data)
    .digest("hex");
  return (
    createHash("sha256").update(expectedSignature).digest("hex") ===
    createHash("sha256").update(signature).digest("hex")
  );
}
function validateCSRFToken(token: string): boolean {
  if (!token) return false;
  return token.length === 64 && /^[a-f0-9]+$/.test(token);
}
function generateVerificationCode(): string {
  const code = randomBytes(3).toString("hex").toUpperCase();
  return code;
}
async function sendVerificationEmail(
  code: string,
  email: string,
  username: string
): Promise<boolean> {
  const SMTP_HOST = process.env.SMTP_HOST;
  const SMTP_PORT = process.env.SMTP_PORT;
  const SMTP_USER = process.env.SMTP_USER;
  const SMTP_PASS = process.env.SMTP_PASS;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    console.error("Email configuration missing");
    return false;
  }
  try {
    const transporter = nodemailer.createTransport({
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
    const mailOptions = {
      from: `"S4S Admin Panel" <${SMTP_USER}>`,
      to: email,
      subject: "Admin Panel Verification Code",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Admin Verification</title>
        </head>
        <body style="font-family: Arial, sans-serif; margin: 0; padding: 0; background-color: #f3f4f6;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: white; border-radius: 12px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <h1 style="color: #0a174e; margin-bottom: 20px;">Admin Panel Access</h1>
              
              <p style="color: #4b5563; margin-bottom: 20px;">
                Hello <strong>${username}</strong>,
              </p>
              
              <p style="color: #4b5563; margin-bottom: 20px;">
                Someone is attempting to access the S4S Admin Panel with your credentials.
              </p>
              
              <div style="background-color: #f8fafc; border-left: 4px solid #0a174e; padding: 20px; margin: 20px 0;">
                <h2 style="color: #0a174e; margin: 0 0 10px 0; font-size: 24px;">Verification Code:</h2>
                <div style="font-family: 'Courier New', monospace; font-size: 32px; font-weight: bold; color: #0a174e; letter-spacing: 4px;">
                  ${code}
                </div>
              </div>
              
              <p style="color: #4b5563; margin-bottom: 20px;">
                This code will expire in <strong>10 minutes</strong>.
              </p>
              
              <p style="color: #4b5563; margin-bottom: 20px;">
                If this wasn't you, please ignore this email or contact the system administrator.
              </p>
              
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #6b7280; font-size: 12px; margin: 0;">
                  This is an automated message from the S4S Admin Panel. Please do not reply to this email.
                </p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
    };
    await transporter.sendMail(mailOptions);
    console.log(
      `Verification email sent successfully to ${email} for user ${username}`
    );
    return true;
  } catch (error) {
    console.error("Failed to send verification email:", error);
    return false;
  }
}
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    console.log(`Admin credential verification attempt from IP: ${clientIP}`);
    if (isRateLimited(clientIP)) {
      console.log(`Rate limited IP: ${clientIP}`);
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429 }
      );
    }
    const contentType = request.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 }
      );
    }
    const csrfToken = request.headers.get("x-csrf-token");
    const apiSignature = request.headers.get("x-api-signature");
    const timestamp = request.headers.get("x-timestamp");
    if (!validateCSRFToken(csrfToken || "")) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    let body;
    try {
      body = await request.text();
    } catch (error) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }
    if (
      !validateAPISignature(
        body,
        parseInt(timestamp || "0"),
        apiSignature || ""
      )
    ) {
      return NextResponse.json(
        { error: "Invalid request signature" },
        { status: 403 }
      );
    }
    let data;
    try {
      data = JSON.parse(body);
    } catch (error) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const { username, password } = data;
    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }
    const validation = await validateUserCredentials(username, password);
    if (!validation.isValid || !validation.email) {
      console.log(
        `Invalid credentials for username: ${username} from IP: ${clientIP}`
      );
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }
    const sessionKey = randomBytes(32).toString("hex");
    const verificationCode = generateVerificationCode();
    const emailSent = await sendVerificationEmail(
      verificationCode,
      validation.email,
      username
    );
    if (!emailSent) {
      console.error(`Failed to send verification email to ${validation.email}`);
      return NextResponse.json(
        { error: "Failed to send verification email. Please try again." },
        { status: 500 }
      );
    }
    const response = NextResponse.json({
      success: true,
      message: "Verification code sent to your email",
    });
    setVerificationDataCookie(
      response,
      sessionKey,
      verificationCode,
      Date.now() + CODE_EXPIRY,
      validation.email
    );
    console.log(
      `Verification email sent successfully to ${validation.email} for user ${username}`
    );
    return response;
  } catch (error: any) {
    console.error("Error in admin verification process:", error);
    return NextResponse.json(
      { error: "Internal server error. Please try again later." },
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