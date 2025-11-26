import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { createHmac, createHash } from "crypto";
const requestCounts = new Map<
  string,
  { count: number; resetTime: number; violations: number }
>();
const RATE_LIMIT = 3;
const RATE_LIMIT_WINDOW = 60000;
const MAX_VIOLATIONS = 5;
const API_SECRET =
  process.env.API_SECRET || "default-dev-secret-do-not-use-in-prod";
const blockedIPs = new Set<string>();
async function trackEmailSent(
  orderId: string,
  total: string,
  customerEmail: string
) {
  try {
    const measurementId = process.env.GA_TRACKING_ID || "G-ZKCBZKQ5MS";
    const clientId = `${Date.now()}.${Math.random()
      .toString(36)
      .substring(2, 15)}`;
    const params = new URLSearchParams({
      v: "1",
      tid: measurementId,
      cid: clientId,
      t: "event",
      ec: "email",
      ea: "customer_confirmation_sent",
      el: orderId,
      ev: String(
        Math.round(parseFloat(total.replace(/[^\d.,]/g, "").replace(",", ".")))
      ),
    });
    await fetch("https://www.google-analytics.com/collect", {
      method: "POST",
      body: params,
    });
    console.log("Email send event tracked for order:", orderId);
  } catch (error) {
    console.error("Failed to track email event:", error);
  }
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
function validateEmailData(data: any): { isValid: boolean; error?: string } {
  const required = [
    "customerName",
    "customerSurname",
    "customerEmail",
    "phone",
    "contactMethod",
    "delivery",
    "items",
    "total",
    "orderId",
  ];
  for (const field of required) {
    if (!data[field]) {
      return { isValid: false, error: `Missing required field: ${field}` };
    }
  }
  if (
    typeof data.customerName !== "string" ||
    data.customerName.length < 1 ||
    data.customerName.length > 100
  ) {
    return { isValid: false, error: "Invalid customer name" };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customerEmail)) {
    return { isValid: false, error: "Invalid email format" };
  }
  if (!/^[a-zA-Z0-9-_]{8,50}$/.test(data.orderId)) {
    return { isValid: false, error: "Invalid order ID format" };
  }
  if (
    !Array.isArray(data.items) ||
    data.items.length === 0 ||
    data.items.length > 20
  ) {
    return { isValid: false, error: "Invalid items array" };
  }
  return { isValid: true };
}
function sanitizeEmailData(data: any) {
  return {
    customerName: data.customerName.trim().slice(0, 100),
    customerSurname: data.customerSurname.trim().slice(0, 100),
    customerEmail: data.customerEmail.trim().toLowerCase().slice(0, 254),
    phone: data.phone.trim().slice(0, 20),
    contactMethod: data.contactMethod,
    delivery: data.delivery.slice(0, 100),
    city: data.city ? data.city.slice(0, 100) : "",
    department: data.department ? data.department.slice(0, 200) : "",
    items: data.items.slice(0, 20).map((item: any) => ({
      name: item.name.slice(0, 200),
      size: item.size.slice(0, 10),
      price: String(item.price).slice(0, 50),
      quantity: Math.min(Math.max(parseInt(item.quantity) || 1, 1), 10),
    })),
    total: String(data.total).slice(0, 50),
    orderId: data.orderId.slice(0, 50),
  };
}
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    if (blockedIPs.has(clientIP)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (isRateLimited(clientIP)) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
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
    const validation = validateEmailData(data);
    if (!validation.isValid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const sanitizedData = sanitizeEmailData(data);
    const SMTP_HOST = process.env.SMTP_HOST;
    const SMTP_PORT = process.env.SMTP_PORT;
    const SMTP_USER = process.env.SMTP_USER;
    const SMTP_PASS = process.env.SMTP_PASS;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
      console.log("Email service not configured");
      return NextResponse.json({
        success: true,
        message: "Email service not available",
      });
    }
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
      connectionTimeout: 10000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    const deliveryInfo =
      sanitizedData.delivery === "Нова Пошта"
        ? `📦 <strong>Спосіб доставки:</strong> ${sanitizedData.delivery}<br>🏪 <strong>Місто:</strong> ${sanitizedData.city}<br>📍 <strong>Відділення:</strong> ${sanitizedData.department}`
        : `🚚 <strong>Спосіб доставки:</strong> ${sanitizedData.delivery}`;
    const itemsHtml = sanitizedData.items
      .map(
        (item: any, index: number) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px 8px; color: #4b5563;">${index + 1}</td>
        <td style="padding: 12px 8px; color: #4b5563; font-weight: 500;">${
          item.name
        }</td>
        <td style="padding: 12px 8px; color: #4b5563; text-align: center;">${
          item.size
        }</td>
        <td style="padding: 12px 8px; color: #4b5563; text-align: center;">${
          item.quantity
        }</td>
        <td style="padding: 12px 8px; color: #4b5563; text-align: right; font-weight: 500;">${
          item.price
        } грн</td>
      </tr>
    `
      )
      .join("");
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>S4S Order Confirmation</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 0; padding: 0; background-color: #f3f4f6; }
          .container { max-width: 600px; margin: 0 auto; background-color: white; }
          .header { background: linear-gradient(135deg, #0a174e 0%, #1b263b 100%); color: white; padding: 40px 30px; text-align: center; }
          .content { padding: 40px 30px; }
          .order-info { background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; margin: 20px 0; }
          .items-list { background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0; }
          .item { padding: 12px 0; border-bottom: 1px solid #e5e7eb; }
          .item:last-child { border-bottom: none; }
          .total { font-size: 18px; font-weight: bold; color: #0a174e; text-align: right; margin-top: 20px; }
          .footer { background-color: #f9fafb; padding: 30px; text-align: center; color: #6b7280; }
          .contact-info { margin-top: 20px; }
          .contact-info a { color: #0a174e; text-decoration: none; }
          h1 { margin: 0; font-size: 28px; font-weight: bold; }
          h2 { color: #0a174e; font-size: 20px; margin-bottom: 16px; }
          p { margin: 8px 0; line-height: 1.6; }
          .success-icon { 
            background-color: #dcfce7; 
            color: #16a34a; 
            width: 60px; 
            height: 60px; 
            border-radius: 50%; 
            margin: 0 auto 20px; 
            font-size: 24px; 
            font-weight: bold;
            line-height: 60px;
            text-align: center;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="success-icon">✓</div>
            <h1>Order Confirmed!</h1>
            <p style="margin: 10px 0 0; opacity: 0.9;">Thank you for your order from S4S Merch Shop</p>
          </div>
          
          <div class="content">
            <p>Dear ${sanitizedData.customerName} ${
      sanitizedData.customerSurname
    },</p>
            
            <p>Thank you for your order! We've received your order and will process it shortly. You'll be contacted via ${
              sanitizedData.contactMethod
            } at ${
      sanitizedData.phone
    } for order confirmation and delivery details.</p>
            
            <div class="order-info">
              <h2>Order Details</h2>
              <p><strong>Order ID:</strong> ${sanitizedData.orderId}</p>
              <p><strong>Customer:</strong> ${sanitizedData.customerName} ${
      sanitizedData.customerSurname
    }</p>
              <p><strong>Email:</strong> ${sanitizedData.customerEmail}</p>
              <p><strong>Phone:</strong> ${sanitizedData.phone}</p>
              <p><strong>Contact Method:</strong> ${
                sanitizedData.contactMethod
              }</p>
              <p><strong>Delivery:</strong> ${deliveryInfo}</p>
              <p><strong>Order Date:</strong> ${new Date().toLocaleDateString(
                "uk-UA",
                {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              )}</p>
            </div>
            <div class="items-list">
              <h2>Items Ordered:</h2>
              ${sanitizedData.items
                .map(
                  (item: any) => `
                <div class="item">
                  <strong>${item.name}</strong> (Size: ${item.size})<br>
                  Quantity: ${item.quantity} × ${item.price}
                </div>
              `
                )
                .join("")}
              <div class="total">
                Total: ${sanitizedData.total}
              </div>
            </div>
            <p style="margin-top: 30px;">If you have any questions about your order, feel free to contact us!</p>
          </div>
          <div class="footer">
            <h2 style="color: #0a174e; font-size: 18px;">S4S Merch Shop</h2>
            <p>Students for Students</p>
            <div class="contact-info">
              <p>📧 Email: <a href="mailto:orders@s4s-merch.com">orders@s4s-merch.com</a></p>
              <p>📱 Telegram: <a href="https://t.me/S4Smerch">@S4Smerch</a></p>
              <p>📷 Instagram: <a href="https://instagram.com/s4s.merch">@s4s.merch</a></p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
    const mailOptions = {
      from: `"S4S Merch Shop" <${SMTP_USER}>`,
      to: sanitizedData.customerEmail,
      subject: `Order Confirmation - S4S Merch Shop #${sanitizedData.orderId}`,
      html: emailHtml,
      headers: {
        "X-Priority": "3",
        "X-MSMail-Priority": "Normal",
        "X-Mailer": "S4S-Merch-System",
      },
    };
    await transporter.sendMail(mailOptions);
    await trackEmailSent(
      sanitizedData.orderId,
      sanitizedData.total,
      sanitizedData.customerEmail
    );
    return NextResponse.json({
      success: true,
      message: "Customer email sent successfully",
    });
  } catch (error: any) {
    console.error("Email sending error:", error);
    if (error.code === "ECONNECTION" || error.code === "ETIMEDOUT") {
      return NextResponse.json(
        {
          error: "Email service temporarily unavailable",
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
        error: "Failed to send email",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal server error",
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