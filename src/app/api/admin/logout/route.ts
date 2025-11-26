import { NextRequest, NextResponse } from "next/server";
import { deleteSessionCookie, getClientIP } from "../auth-utils";
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    console.log(`Admin logout request from IP: ${clientIP}`);
    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully",
    });
    deleteSessionCookie(response);
    response.cookies.delete("admin-verification");
    console.log(`Admin session cleared for IP: ${clientIP}`);
    return response;
  } catch (error: any) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: "Logout failed" }, { status: 500 });
  }
}