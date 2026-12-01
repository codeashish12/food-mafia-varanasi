import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { cookies } from "next/headers";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { getLocalAdminRecord, setLocalAdminRecord } from "@/lib/data-store";

const SESSION_COOKIE_NAME = "fm_admin_session";
const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const SECRET_FILE_PATH = IS_SERVERLESS
  ? path.join(os.tmpdir(), "food-mafia-data", ".session_secret")
  : path.join(process.cwd(), ".data", ".session_secret");

export interface AdminIdentity {
  email: string;
  role: "owner" | "manager";
  provider: "supabase" | "local";
}

async function getSessionSecret(): Promise<string> {
  if (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 16) {
    return process.env.ADMIN_SESSION_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ADMIN_SESSION_SECRET environment variable must be configured in production."
    );
  }
  await fs.mkdir(path.dirname(SECRET_FILE_PATH), { recursive: true });
  try {
    return (await fs.readFile(SECRET_FILE_PATH, "utf-8")).trim();
  } catch {
    const generated = crypto.randomBytes(32).toString("hex");
    await fs.writeFile(SECRET_FILE_PATH, generated, "utf-8");
    return generated;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

async function signPayload(payload: object): Promise<string> {
  const secret = await getSessionSecret();
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

async function verifyToken(
  token: string
): Promise<{ email: string; role: "owner" | "manager"; exp: number } | null> {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const secret = await getSessionSecret();
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(data)
      .digest("base64url");
    if (
      Buffer.byteLength(sig) !== Buffer.byteLength(expectedSig) ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(data, "base64url").toString("utf-8")
    ) as { email: string; role: "owner" | "manager"; exp: number };
    if (!decoded.exp || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function getAuthenticatedAdmin(): Promise<AdminIdentity | null> {
  // 1. Check Supabase Auth + Role Table when Supabase is configured
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("admin_profiles")
          .select("email, role")
          .eq("id", user.id)
          .maybeSingle();
        if (profile && (profile.role === "owner" || profile.role === "manager")) {
          return {
            email: profile.email,
            role: profile.role,
            provider: "supabase",
          };
        }
      }
    }
  }

  // 2. Check signed local HTTP-only session cookie
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = await verifyToken(token);
  if (!decoded) return null;

  return {
    email: decoded.email,
    role: decoded.role,
    provider: "local",
  };
}

export async function isLocalAdminInitialized(): Promise<boolean> {
  if (
    process.env.ADMIN_BOOTSTRAP_EMAIL &&
    process.env.ADMIN_BOOTSTRAP_PASSWORD
  ) {
    return true;
  }
  const existing = await getLocalAdminRecord();
  return Boolean(existing);
}

export async function registerFirstLocalAdmin(
  email: string,
  password: string
): Promise<void> {
  if (isSupabaseConfigured()) {
    throw new Error("Supabase Auth is active; create admin users in Supabase.");
  }
  const alreadyInitialized = await isLocalAdminInitialized();
  if (alreadyInitialized) {
    throw new Error("An admin account is already configured.");
  }
  await setLocalAdminRecord({
    email: email.trim().toLowerCase(),
    passwordHash: hashPassword(password),
    role: "owner",
  });
}

export async function verifyLocalAdminCredentials(
  email: string,
  password: string
): Promise<{ email: string; role: "owner" | "manager" } | null> {
  const normalized = email.trim().toLowerCase();

  if (
    process.env.ADMIN_BOOTSTRAP_EMAIL &&
    process.env.ADMIN_BOOTSTRAP_PASSWORD
  ) {
    if (
      normalized === process.env.ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase() &&
      password === process.env.ADMIN_BOOTSTRAP_PASSWORD
    ) {
      return { email: normalized, role: "owner" };
    }
  }

  const stored = await getLocalAdminRecord();
  if (!stored) return null;
  if (stored.email !== normalized) return null;
  if (!verifyPassword(password, stored.passwordHash)) return null;
  return { email: stored.email, role: stored.role };
}

export async function createAdminSessionCookie(identity: {
  email: string;
  role: "owner" | "manager";
}) {
  const token = await signPayload({
    email: identity.email,
    role: identity.role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
