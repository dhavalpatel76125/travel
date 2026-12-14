// Simple password login for the admin panel (one shared password from ADMIN_PASSWORD).
import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "ld_admin";

function token() {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("ld-admin-session-v1").digest("hex");
}

function same(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordMatches(input) {
  const pw = process.env.ADMIN_PASSWORD;
  return Boolean(pw) && same(input ?? "", pw);
}

export async function isAdmin() {
  const t = token();
  if (!t) return false;
  const c = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(c) && same(c, t);
}

export async function startAdminSession() {
  (await cookies()).set(ADMIN_COOKIE, token(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}
