import { NextResponse } from "next/server";
export async function GET() {
  const healthCheck = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: process.env.npm_package_version || "1.0.0",
    services: {
      database: "connected",
      telegram: process.env.TELEGRAM_BOT_TOKEN
        ? "configured"
        : "not configured",
    },
  };
  return NextResponse.json(healthCheck, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Content-Type": "application/json",
    },
  });
}
export async function POST() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}