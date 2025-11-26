import { NextRequest, NextResponse } from "next/server";
import {
  getVerificationDataFromCookie,
  updateVerificationDataCookie,
  deleteVerificationDataCookie,
  createSessionCookie,
  getClientIP,
  MAX_ATTEMPTS,
} from "../auth-utils";
const attemptLimits = new Map<string, { count: number; resetTime: number }>();
const MAX_TOTAL_ATTEMPTS = 10;
const ATTEMPT_WINDOW = 3600000;
export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    console.log(`Code verification attempt from IP: ${clientIP}`);
    const now = Date.now();
    const attemptData = attemptLimits.get(clientIP);
    if (
      attemptData &&
      now < attemptData.resetTime &&
      attemptData.count >= MAX_TOTAL_ATTEMPTS
    ) {
      console.log(`IP ${clientIP} exceeded maximum attempts`);
      return NextResponse.json(
        { error: "Too many verification attempts. Please try again later." },
        { status: 429 }
      );
    }
    if (!attemptData || now > attemptData.resetTime) {
      attemptLimits.set(clientIP, {
        count: 1,
        resetTime: now + ATTEMPT_WINDOW,
      });
    } else {
      attemptData.count++;
    }
    const { code, username } = await request.json();
    if (!code || !username) {
      return NextResponse.json(
        { error: "Verification code and username are required" },
        { status: 400 }
      );
    }
    const sessionData = getVerificationDataFromCookie(request);
    if (!sessionData) {
      console.log(`No session data found for IP: ${clientIP}`);
      return NextResponse.json(
        { error: "No verification session found. Please start over." },
        { status: 401 }
      );
    }
    if (Date.now() > sessionData.expires) {
      console.log(`Expired session for IP: ${clientIP}`);
      const response = NextResponse.json(
        { error: "Verification code expired. Please request a new code." },
        { status: 401 }
      );
      deleteVerificationDataCookie(response);
      return response;
    }
    if (sessionData.attempts >= MAX_ATTEMPTS) {
      console.log(`Maximum attempts reached for session from IP: ${clientIP}`);
      const response = NextResponse.json(
        { error: "Maximum verification attempts reached. Please start over." },
        { status: 401 }
      );
      deleteVerificationDataCookie(response);
      return response;
    }
    if (code.toUpperCase().trim() !== sessionData.code.toUpperCase().trim()) {
      console.log(`Invalid code attempt from IP: ${clientIP}`);
      sessionData.attempts++;
      if (sessionData.attempts >= MAX_ATTEMPTS) {
        const response = NextResponse.json(
          {
            error: "Maximum verification attempts reached. Please start over.",
          },
          { status: 401 }
        );
        deleteVerificationDataCookie(response);
        return response;
      }
      const response = NextResponse.json(
        {
          error: `Invalid code. ${
            MAX_ATTEMPTS - sessionData.attempts
          } attempts remaining.`,
        },
        { status: 401 }
      );
      updateVerificationDataCookie(response, sessionData);
      return response;
    }
    console.log(
      `Successful admin authentication for user: ${username} from IP: ${clientIP}`
    );
    const response = NextResponse.json({
      success: true,
      message: "Authentication successful",
      username,
    });
    createSessionCookie(response, clientIP);
    deleteVerificationDataCookie(response);
    attemptLimits.delete(clientIP);
    return response;
  } catch (error: any) {
    console.error("Code verification error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}