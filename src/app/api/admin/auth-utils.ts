import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
export const MAX_ATTEMPTS = 5;
export const SESSION_DURATION = 7200000;
interface AdminUser {
  username: string;
  email: string;
  passwordHash: string;
}
function getAdminUsers(): AdminUser[] {
  const users: AdminUser[] = [];
  for (let i = 1; i <= 4; i++) {
    const username = process.env[`ADMIN_USER_${i}_USERNAME`];
    const passwordHash = process.env[`ADMIN_USER_${i}_PASSWORD_HASH`];
    const email = process.env[`ADMIN_USER_${i}_EMAIL`];
    if (username && passwordHash && email) {
      users.push({
        username: username.trim(),
        email: email.trim(),
        passwordHash: passwordHash.trim(),
      });
    }
  }
  return users;
}
export async function validateUserCredentials(
  username: string,
  password: string
): Promise<{ isValid: boolean; email?: string }> {
  if (!username || !password) {
    return { isValid: false };
  }
  const adminUsers = getAdminUsers();
  const user = adminUsers.find(
    (u) => u.username.toLowerCase() === username.toLowerCase().trim()
  );
  if (!user) {
    await bcrypt.compare(
      "dummy",
      "$2b$12$dummy.hash.to.prevent.timing.attacks"
    );
    return { isValid: false };
  }
  try {
    const isValid = await bcrypt.compare(password, user.passwordHash);
    return {
      isValid,
      email: isValid ? user.email : undefined,
    };
  } catch (error) {
    console.error("Password comparison error:", error);
    return { isValid: false };
  }
}
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
}
export function generateSessionToken(ip: string): string {
  const randomData = `${ip}-${Date.now()}-${Math.random()}`;
  return createHash("sha256").update(randomData).digest("hex");
}
export function setVerificationDataCookie(
  response: NextResponse,
  sessionKey: string,
  code: string,
  expires: number,
  email: string
): void {
  const data = {
    code,
    expires,
    attempts: 0,
    sessionKey,
    email,
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString("base64");
  response.cookies.set("admin-verification", encoded, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 600,
  });
}
export function getVerificationDataFromCookie(
  request: NextRequest
): {
  code: string;
  expires: number;
  attempts: number;
  sessionKey: string;
  email: string;
} | null {
  try {
    const cookie = request.cookies.get("admin-verification")?.value;
    if (!cookie) return null;
    const decoded = Buffer.from(cookie, "base64").toString("utf8");
    return JSON.parse(decoded);
  } catch (error) {
    return null;
  }
}
export function updateVerificationDataCookie(
  response: NextResponse,
  data: {
    code: string;
    expires: number;
    attempts: number;
    sessionKey: string;
    email: string;
  }
): void {
  const encoded = Buffer.from(JSON.stringify(data)).toString("base64");
  response.cookies.set("admin-verification", encoded, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 600,
  });
}
export function deleteVerificationDataCookie(response: NextResponse): void {
  response.cookies.delete("admin-verification");
}
export function createSessionCookie(
  response: NextResponse,
  ip: string
): string {
  const token = generateSessionToken(ip);
  const sessionData = {
    token,
    expires: Date.now() + SESSION_DURATION,
    ip,
    created: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(sessionData)).toString("base64");
  response.cookies.set("admin-auth", encoded, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: SESSION_DURATION / 1000,
    path: "/",
  });
  return token;
}
export function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "127.0.0.1"
  );
}
export function validateSessionFromCookie(request: NextRequest): boolean {
  try {
    const cookie = request.cookies.get("admin-auth")?.value;
    if (!cookie) {
      console.log("No admin auth cookie found");
      return false;
    }
    const decoded = Buffer.from(cookie, "base64").toString("utf8");
    const sessionData = JSON.parse(decoded);
    if (!sessionData.token || !sessionData.expires || !sessionData.ip) {
      console.log("Invalid session data structure");
      return false;
    }
    if (Date.now() > sessionData.expires) {
      console.log("Session expired");
      return false;
    }
    const currentIp = getClientIP(request);
    if (sessionData.ip !== currentIp) {
      console.log(
        `IP mismatch: session IP ${sessionData.ip}, current IP ${currentIp}`
      );
      return false;
    }
    console.log("Session validation successful");
    return true;
  } catch (error) {
    console.error("Session validation error:", error);
    return false;
  }
}
export function deleteSessionCookie(response: NextResponse): void {
  response.cookies.delete("admin-auth");
}
export function isValidAdminToken(token: string, ip: string): boolean {
  return false;
}
export async function validateAdminAccess(
  request: NextRequest
): Promise<boolean> {
  const isValidSession = validateSessionFromCookie(request);
  if (!isValidSession) {
    console.log("Admin access denied: Invalid session");
    return false;
  }
  return true;
}