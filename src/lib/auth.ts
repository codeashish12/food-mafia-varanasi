import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { cookies } from "next/headers";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  getCustomerByPhone,
  getLocalAdminRecord,
  getRiderByPhone,
  setLocalAdminRecord,
} from "@/lib/data-store";

const SESSION_COOKIE_NAME = "fm_admin_session";
const RIDER_COOKIE_NAME = "fm_rider_session";
const CUSTOMER_COOKIE_NAME = "fm_customer_session";
const ORDER_ACCESS_COOKIE_NAME = "fm_order_access";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const SECRET_FILE_PATH = IS_SERVERLESS
  ? path.join(os.tmpdir(), "food-mafia-data", ".session_secret")
  : path.join(process.cwd(), ".data", ".session_secret");

const globalForSecret = globalThis as unknown as {
  __foodMafiaEphemeralSecret?: string;
};

export function hasConfiguredAdminSessionSecret(): boolean {
  return (process.env.ADMIN_SESSION_SECRET ?? "").trim().length >= 16;
}

export interface AdminIdentity {
  email: string;
  role: "owner" | "manager" | "kitchen";
  provider: "supabase" | "local";
}

export interface RiderIdentity {
  id: string;
  name: string;
  phone: string;
}

export interface CustomerIdentity {
  id: string;
  name: string;
  phone: string;
}

async function getSessionSecret(): Promise<string> {
  const configuredSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configuredSecret && configuredSecret.length >= 16) {
    return configuredSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ADMIN_SESSION_SECRET must be configured with at least 16 non-whitespace characters in production."
    );
  }
  if (globalForSecret.__foodMafiaEphemeralSecret) {
    return globalForSecret.__foodMafiaEphemeralSecret;
  }
  try {
    await fs.mkdir(path.dirname(SECRET_FILE_PATH), { recursive: true });
    try {
      const existing = (await fs.readFile(SECRET_FILE_PATH, "utf-8")).trim();
      globalForSecret.__foodMafiaEphemeralSecret = existing;
      return existing;
    } catch {
      const generated = crypto.randomBytes(32).toString("hex");
      await fs.writeFile(SECRET_FILE_PATH, generated, "utf-8");
      globalForSecret.__foodMafiaEphemeralSecret = generated;
      return generated;
    }
  } catch {
    const generated = crypto.randomBytes(32).toString("hex");
    globalForSecret.__foodMafiaEphemeralSecret = generated;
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

async function verifyToken<T extends { exp: number }>(
  token: string
): Promise<T | null> {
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
    ) as T;
    if (!decoded.exp || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function getAuthenticatedAdmin(): Promise<AdminIdentity | null> {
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
        if (
          profile &&
          (profile.role === "owner" ||
            profile.role === "manager" ||
            profile.role === "kitchen")
        ) {
          return {
            email: profile.email,
            role: profile.role,
            provider: "supabase",
          };
        }
      }
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = await verifyToken<{
    email: string;
    role: "owner" | "manager" | "kitchen";
    exp: number;
  }>(token);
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
): Promise<{ email: string; role: "owner" | "manager" | "kitchen" } | null> {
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
  role: "owner" | "manager" | "kitchen";
}) {
  const token = await signPayload({
    email: identity.email,
    role: identity.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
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

// Rider Auth Helpers
export async function verifyRiderCredentials(
  phone: string,
  pin: string
): Promise<RiderIdentity | null> {
  const rider = await getRiderByPhone(phone.trim());
  if (!rider) return null;
  if (!verifyPassword(pin, rider.accessPinHash)) return null;
  return { id: rider.id, name: rider.name, phone: rider.phone };
}

export async function createRiderSessionCookie(identity: RiderIdentity) {
  const token = await signPayload({
    ...identity,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });
  const cookieStore = await cookies();
  cookieStore.set(RIDER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function getAuthenticatedRider(): Promise<RiderIdentity | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(RIDER_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = await verifyToken<RiderIdentity & { exp: number }>(token);
  if (!decoded) return null;
  return { id: decoded.id, name: decoded.name, phone: decoded.phone };
}

export async function clearRiderSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(RIDER_COOKIE_NAME);
}

// Customer Account Session Helpers
export async function createCustomerSessionCookie(identity: CustomerIdentity) {
  const token = await signPayload({
    ...identity,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14,
  });
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function getAuthenticatedCustomer(): Promise<CustomerIdentity | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = await verifyToken<CustomerIdentity & { exp: number }>(token);
  if (!decoded) return null;
  const record = await getCustomerByPhone(decoded.phone);
  if (!record) return null;
  return { id: record.id, name: record.name, phone: record.phone };
}

export async function clearCustomerSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(CUSTOMER_COOKIE_NAME);
}

// Signed per-browser recent order access (allows immediate invoice/track after checkout)
export async function grantBrowserOrderAccessCookie(orderCode: string) {
  const normalized = orderCode.trim().toUpperCase();
  if (!normalized) return;

  const cookieStore = await cookies();
  const existingToken = cookieStore.get(ORDER_ACCESS_COOKIE_NAME)?.value;
  let existingCodes: string[] = [];
  if (existingToken) {
    const decoded = await verifyToken<{ codes: string[]; exp: number }>(
      existingToken
    );
    if (decoded && Array.isArray(decoded.codes)) {
      existingCodes = decoded.codes;
    }
  }

  const nextCodes = Array.from(new Set([normalized, ...existingCodes])).slice(
    0,
    12
  );
  const token = await signPayload({
    codes: nextCodes,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });

  cookieStore.set(ORDER_ACCESS_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function hasBrowserOrderAccess(
  orderCode: string
): Promise<boolean> {
  const normalized = orderCode.trim().toUpperCase();
  if (!normalized) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ORDER_ACCESS_COOKIE_NAME)?.value;
  if (!token) return false;
  const decoded = await verifyToken<{ codes: string[]; exp: number }>(token);
  if (!decoded || !Array.isArray(decoded.codes)) return false;
  return decoded.codes.includes(normalized);
}
