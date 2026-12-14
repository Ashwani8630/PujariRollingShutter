import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cookies } from "next/headers";
import type { AdminUserRole, PublicAdminUser } from "./admin-access-types";

export type { AdminUserRole, PublicAdminUser };

export const ADMIN_SESSION_COOKIE = "pujari_admin_session";
export const ADMIN_OTP_COOKIE = "pujari_otp_challenge";

const SESSION_TTL_SECONDS = 60 * 60 * 5; // 5 hours (require re-login every 5 hours)
const SETUP_SESSION_TTL_SECONDS = 60 * 15; // 15 minutes for mandatory 2FA enrollment
const OTP_TTL_SECONDS = 60 * 10; // 10 minutes
const OTP_MAX_VERIFY_ATTEMPTS = 5;
const TOTP_STEP_SECONDS = 30;
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function getLocalEnvValue(key: string): string {
  if (!process.env.VERCEL) {
    try {
      const envLocalPath = path.join(process.cwd(), ".env.local");
      if (fs.existsSync(envLocalPath)) {
        const lines = fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/);
        const pattern = new RegExp(`^${key}\\s*=\\s*(.+)$`);
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || line.startsWith("#")) continue;
          const match = pattern.exec(line);
          if (match) {
            return match[1].trim().replace(/^(['"])(.*)\1$/, "$2");
          }
        }
      }
    } catch {
      // Fall back to process.env below
    }
  }
  return (process.env[key] || "").trim();
}

/**
 * 2FA (TOTP Authenticator) is paused unless ADMIN_2FA_ENABLED="true" is set.
 * When paused, admin login requires Email OTP only and preserves existing 2FA secrets.
 */
export function isTwoFactorAuthEnabled(): boolean {
  return getLocalEnvValue("ADMIN_2FA_ENABLED") === "true";
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "pujari-data")
  : path.join(process.cwd(), "data");
const USERS_FILE_PATH = path.join(DATA_DIR, "admin-users.json");
const CHALLENGES_FILE_PATH = path.join(DATA_DIR, "otp-challenges.json");

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: AdminUserRole;
  totpEnabled?: boolean;
  totpSecretEncrypted?: string;
  totpPendingSecretEncrypted?: string;
  totpLastUsedStep?: number;
  recoveryCodeHashes?: string[];
  createdAt: string;
  updatedAt?: string;
}

interface StoredUsersFile {
  users: AdminUserRecord[];
}

interface StoredOtpChallenge {
  jti: string;
  userId: string;
  email: string;
  otpHash: string;
  expiresAt: number;
  attemptsLeft: number;
}

export interface SessionPayload {
  userId: string;
  name: string;
  role: AdminUserRole;
  email: string;
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
  exp: number;
}

export function isPrivilegedRole(role: AdminUserRole): boolean {
  return role === "owner" || role === "admin";
}

function getConfiguredSecret(): string {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  return (
    process.env.ADMIN_SESSION_SECRET ||
    crypto
      .createHash("sha256")
      .update(`${email}:pujari-fallback-secret`)
      .digest("hex")
  );
}

function getEncryptionKey(): Buffer {
  return crypto.createHash("sha256").update(getConfiguredSecret()).digest();
}

function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString(
    "base64url"
  )}.${encrypted.toString("base64url")}`;
}

function decryptSecret(encoded: string | undefined): string | null {
  if (!encoded) return null;
  const parts = encoded.split(".");
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const ciphertext = Buffer.from(parts[2], "base64url");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      iv
    );
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getConfiguredAdminEmail(): string {
  const candidate = normalizeEmail(getLocalEnvValue("ADMIN_EMAIL"));
  if (isValidEmail(candidate)) {
    return candidate;
  }
  return normalizeEmail(process.env.ADMIN_EMAIL || "");
}

function seedUsersIfNeeded(): AdminUserRecord[] {
  const seedEmail = getConfiguredAdminEmail();
  if (!seedEmail || !isValidEmail(seedEmail)) {
    return [];
  }
  const initialUser: AdminUserRecord = {
    id: "owner-primary",
    name: "Workshop Owner",
    email: seedEmail,
    role: "owner",
    totpEnabled: false,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  const users = [initialUser];
  writeAdminUsers(users);
  return users;
}

function writeAdminUsers(users: AdminUserRecord[]): void {
  fs.mkdirSync(path.dirname(USERS_FILE_PATH), { recursive: true });
  const payload: StoredUsersFile = { users };
  fs.writeFileSync(USERS_FILE_PATH, JSON.stringify(payload, null, 2), "utf8");
}

function syncPrimaryEnvAdmin(users: AdminUserRecord[]): AdminUserRecord[] {
  const envEmail = getConfiguredAdminEmail();
  if (!envEmail || !isValidEmail(envEmail)) {
    const onlyPrimary = users.filter((u) => u.id === "owner-primary");
    if (onlyPrimary.length !== users.length && onlyPrimary.length > 0) {
      writeAdminUsers(onlyPrimary);
      return onlyPrimary;
    }
    return users;
  }

  const today = new Date().toISOString().slice(0, 10);
  const primary = users.find((u) => u.id === "owner-primary");

  if (!primary) {
    const created: AdminUserRecord = {
      id: "owner-primary",
      name: "Workshop Owner",
      email: envEmail,
      role: "owner",
      totpEnabled: false,
      createdAt: today,
    };
    const nextUsers = [created];
    writeAdminUsers(nextUsers);
    return nextUsers;
  }

  const hasExtraUsers = users.some((u) => u.id !== "owner-primary");
  if (
    normalizeEmail(primary.email) !== envEmail ||
    primary.role !== "owner" ||
    hasExtraUsers
  ) {
    const updatedPrimary: AdminUserRecord = {
      ...primary,
      email: envEmail,
      role: "owner",
      updatedAt:
        normalizeEmail(primary.email) !== envEmail ? today : primary.updatedAt,
    };
    const nextUsers = [updatedPrimary];
    writeAdminUsers(nextUsers);
    return nextUsers;
  }

  return users;
}

export function listAdminUsers(): AdminUserRecord[] {
  try {
    if (!fs.existsSync(USERS_FILE_PATH)) {
      return seedUsersIfNeeded();
    }
    const raw = fs.readFileSync(USERS_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoredUsersFile>;
    if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
      return seedUsersIfNeeded();
    }
    const validUsers = parsed.users.filter(
      (u): u is AdminUserRecord =>
        Boolean(u) &&
        typeof u.id === "string" &&
        typeof u.name === "string" &&
        typeof u.email === "string" &&
        Boolean(u.email.trim()) &&
        (u.role === "owner" || u.role === "admin" || u.role === "user")
    );
    if (validUsers.length === 0) {
      return seedUsersIfNeeded();
    }
    return syncPrimaryEnvAdmin(validUsers);
  } catch {
    return seedUsersIfNeeded();
  }
}

export function toPublicAdminUser(u: AdminUserRecord): PublicAdminUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    twoFactorEnabled: Boolean(u.totpEnabled && u.totpSecretEncrypted),
    isEnvControlled: u.id === "owner-primary",
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function listPublicAdminUsers(): PublicAdminUser[] {
  return listAdminUsers().map(toPublicAdminUser);
}

export function findAdminUserByEmail(rawEmail: string): AdminUserRecord | null {
  const norm = normalizeEmail(rawEmail);
  if (!isValidEmail(norm)) return null;
  const users = listAdminUsers();
  return (
    users.find((u) => safeEqualStrings(normalizeEmail(u.email), norm)) || null
  );
}

export function createAdminUser(input: {
  name: string;
  email: string;
  role: AdminUserRole;
}):
  | { ok: true; user: PublicAdminUser; users: PublicAdminUser[] }
  | { ok: false; error: string; status: number } {
  void input;
  return {
    ok: false,
    error:
      "Additional user creation is disabled. Owner login email is controlled directly via ADMIN_EMAIL in .env.local.",
    status: 403,
  };
}

export function updateAdminUser(input: {
  id: string;
  name?: string;
  email?: string;
  role?: AdminUserRole;
  actorUserId: string;
}):
  | { ok: true; user: PublicAdminUser; users: PublicAdminUser[] }
  | { ok: false; error: string; status: number } {
  const users = listAdminUsers();
  const target = users.find((u) => u.id === input.id);
  if (!target) {
    return { ok: false, error: "User not found.", status: 404 };
  }

  const nextName =
    input.name !== undefined ? input.name.trim() : target.name;
  const nextEmail =
    input.email !== undefined ? normalizeEmail(input.email) : target.email;
  const nextRole = input.role !== undefined ? input.role : target.role;

  if (!nextName) {
    return { ok: false, error: "User name cannot be empty.", status: 400 };
  }
  if (!isValidEmail(nextEmail)) {
    return {
      ok: false,
      error: "Please enter a valid email address.",
      status: 400,
    };
  }

  if (target.id === "owner-primary") {
    if (
      (input.email !== undefined && nextEmail !== normalizeEmail(target.email)) ||
      (input.role !== undefined && nextRole !== "owner")
    ) {
      return {
        ok: false,
        error:
          "Primary admin email and role are controlled by ADMIN_EMAIL in .env.local and cannot be changed in the Admin Panel.",
        status: 403,
      };
    }
  }

  if (
    target.id === input.actorUserId &&
    input.email !== undefined &&
    nextEmail !== normalizeEmail(target.email)
  ) {
    return {
      ok: false,
      error: "Admins cannot change their own login email from the dashboard.",
      status: 403,
    };
  }

  // Ensure at least one Admin/Owner always remains
  if (isPrivilegedRole(target.role) && !isPrivilegedRole(nextRole)) {
    const privilegedCount = users.filter((u) => isPrivilegedRole(u.role)).length;
    if (privilegedCount <= 1) {
      return {
        ok: false,
        error: "At least one Admin or Owner account must remain.",
        status: 400,
      };
    }
    if (target.id === input.actorUserId) {
      return {
        ok: false,
        error: "Cannot demote the account currently signed in.",
        status: 400,
      };
    }
  }

  const conflict = users.find(
    (u) => u.id !== target.id && normalizeEmail(u.email) === nextEmail
  );
  if (conflict) {
    return {
      ok: false,
      error: `Email "${nextEmail}" is already assigned to ${conflict.name}.`,
      status: 409,
    };
  }

  const updatedUser: AdminUserRecord = {
    ...target,
    name: nextName,
    email: nextEmail,
    role: nextRole,
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  const nextUsers = users.map((u) => (u.id === target.id ? updatedUser : u));
  writeAdminUsers(nextUsers);
  return {
    ok: true,
    user: toPublicAdminUser(updatedUser),
    users: nextUsers.map(toPublicAdminUser),
  };
}

export function deleteAdminUser(
  id: string,
  actorUserId: string
):
  | { ok: true; users: PublicAdminUser[] }
  | { ok: false; error: string; status: number } {
  const users = listAdminUsers();
  const target = users.find((u) => u.id === id);
  if (!target) {
    return { ok: false, error: "User not found.", status: 404 };
  }
  if (target.id === "owner-primary") {
    return {
      ok: false,
      error:
        "Primary admin account is controlled by .env.local and cannot be deleted.",
      status: 403,
    };
  }
  if (target.id === actorUserId) {
    return {
      ok: false,
      error: "Cannot delete the account currently signed in.",
      status: 400,
    };
  }
  if (isPrivilegedRole(target.role)) {
    const privilegedCount = users.filter((u) => isPrivilegedRole(u.role)).length;
    if (privilegedCount <= 1) {
      return {
        ok: false,
        error: "At least one Admin or Owner account must remain.",
        status: 400,
      };
    }
  }

  const next = users.filter((u) => u.id !== id);
  writeAdminUsers(next);
  return { ok: true, users: next.map(toPublicAdminUser) };
}

// ---------- RFC 6238 TOTP & Recovery Codes (2FA) ----------

function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function computeTotpAtStep(secretBase32: string, step: number): string {
  const key = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function verifyTotpToken(
  secretBase32: string,
  codeInput: string,
  lastUsedStep?: number
): { valid: true; usedStep: number } | { valid: false } {
  const clean = codeInput.replace(/\D/g, "");
  if (clean.length !== 6) return { valid: false };

  const currentStep = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS);
  for (const delta of [-1, 0, 1]) {
    const step = currentStep + delta;
    if (step < 0) continue;
    if (typeof lastUsedStep === "number" && step <= lastUsedStep) {
      continue;
    }
    const expected = computeTotpAtStep(secretBase32, step);
    if (safeEqualStrings(clean, expected)) {
      return { valid: true, usedStep: step };
    }
  }
  return { valid: false };
}

function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashRecoveryCode(code: string): string {
  return crypto
    .createHmac("sha256", getConfiguredSecret())
    .update(`recovery:${normalizeRecoveryCode(code)}`)
    .digest("hex");
}

function generateRecoveryCodes(count = 6): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(4).toString("hex").toUpperCase();
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function beginTwoFactorSetup(userId: string):
  | {
      ok: true;
      secret: string;
      otpauthUrl: string;
      email: string;
    }
  | { ok: false; error: string; status: number } {
  const users = listAdminUsers();
  const user = users.find((u) => u.id === userId);
  if (!user || !isPrivilegedRole(user.role)) {
    return {
      ok: false,
      error: "Admin or Owner user not found.",
      status: 404,
    };
  }

  const secret = generateBase32Secret(20);
  const encrypted = encryptSecret(secret);
  const next = users.map((u) =>
    u.id === user.id ? { ...u, totpPendingSecretEncrypted: encrypted } : u
  );
  writeAdminUsers(next);

  const label = encodeURIComponent(`Pujari Admin:${user.email}`);
  const issuer = encodeURIComponent("Pujari Admin");
  const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

  return {
    ok: true,
    secret,
    otpauthUrl,
    email: user.email,
  };
}

export function confirmTwoFactorSetup(
  userId: string,
  totpCode: string
):
  | {
      ok: true;
      user: AdminUserRecord;
      recoveryCodes: string[];
    }
  | { ok: false; error: string; status: number } {
  const users = listAdminUsers();
  const user = users.find((u) => u.id === userId);
  if (!user || !isPrivilegedRole(user.role)) {
    return { ok: false, error: "User not found.", status: 404 };
  }

  const secret = decryptSecret(user.totpPendingSecretEncrypted);
  if (!secret) {
    return {
      ok: false,
      error: "No pending 2FA setup found. Click Generate Setup Key first.",
      status: 400,
    };
  }

  const check = verifyTotpToken(secret, totpCode);
  if (!check.valid) {
    return {
      ok: false,
      error:
        "Incorrect 6-digit Authenticator code. Ensure your device clock is accurate and retry.",
      status: 401,
    };
  }

  const recoveryCodes = generateRecoveryCodes(6);
  const recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);

  const updatedUser: AdminUserRecord = {
    ...user,
    totpEnabled: true,
    totpSecretEncrypted: encryptSecret(secret),
    totpLastUsedStep: check.usedStep,
    recoveryCodeHashes,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  delete updatedUser.totpPendingSecretEncrypted;

  const nextUsers = users.map((u) => (u.id === user.id ? updatedUser : u));
  writeAdminUsers(nextUsers);
  return { ok: true, user: updatedUser, recoveryCodes };
}

export function regenerateBackupCodes(
  userId: string,
  totpCode: string
):
  | { ok: true; recoveryCodes: string[] }
  | { ok: false; error: string; status: number } {
  const users = listAdminUsers();
  const user = users.find((u) => u.id === userId);
  if (!user || !user.totpEnabled || !user.totpSecretEncrypted) {
    return { ok: false, error: "2FA is not enabled on this account.", status: 400 };
  }
  const secret = decryptSecret(user.totpSecretEncrypted);
  if (!secret) {
    return { ok: false, error: "2FA key could not be decrypted.", status: 500 };
  }
  const check = verifyTotpToken(secret, totpCode, user.totpLastUsedStep);
  if (!check.valid) {
    return {
      ok: false,
      error: "Invalid 6-digit Authenticator code.",
      status: 401,
    };
  }
  const recoveryCodes = generateRecoveryCodes(6);
  const recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);
  const nextUsers = users.map((u) =>
    u.id === user.id
      ? {
          ...u,
          totpLastUsedStep: check.usedStep,
          recoveryCodeHashes,
        }
      : u
  );
  writeAdminUsers(nextUsers);
  return { ok: true, recoveryCodes };
}

// ---------- Email OTP Challenges & Delivery ----------

function readChallenges(): Record<string, StoredOtpChallenge> {
  try {
    if (!fs.existsSync(CHALLENGES_FILE_PATH)) return {};
    const raw = fs.readFileSync(CHALLENGES_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Record<string, StoredOtpChallenge>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeChallenges(map: Record<string, StoredOtpChallenge>): void {
  const now = Math.floor(Date.now() / 1000);
  const pruned: Record<string, StoredOtpChallenge> = {};
  for (const [k, v] of Object.entries(map)) {
    if (v && v.expiresAt > now && v.attemptsLeft > 0) {
      pruned[k] = v;
    }
  }
  fs.mkdirSync(path.dirname(CHALLENGES_FILE_PATH), { recursive: true });
  fs.writeFileSync(CHALLENGES_FILE_PATH, JSON.stringify(pruned), "utf8");
}

function hashOtp(jti: string, otp: string): string {
  return crypto
    .createHmac("sha256", getConfiguredSecret())
    .update(`${jti}:${otp.trim()}`)
    .digest("hex");
}

function signCookiePayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getConfiguredSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyCookiePayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getConfiguredSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqualStrings(providedSig, expectedSig)) return null;
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function isEmailOtpConfigured(): boolean {
  const effectiveSmtpUser =
    getLocalEnvValue("SMTP_USER") || getConfiguredAdminEmail();
  const hasSmtp = Boolean(effectiveSmtpUser && getLocalEnvValue("SMTP_PASS"));
  const hasResend = Boolean(getLocalEnvValue("RESEND_API_KEY"));
  const hasWebhook = Boolean(getLocalEnvValue("OTP_WEBHOOK_URL"));
  return hasSmtp || hasResend || hasWebhook;
}

export function createOtpChallenge(user: AdminUserRecord): {
  otp: string;
  challengeCookieToken: string;
  expiresInSeconds: number;
} {
  const jti = crypto.randomUUID();
  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = Math.floor(Date.now() / 1000) + OTP_TTL_SECONDS;

  const challenges = readChallenges();
  challenges[jti] = {
    jti,
    userId: user.id,
    email: normalizeEmail(user.email),
    otpHash: hashOtp(jti, otp),
    expiresAt,
    attemptsLeft: OTP_MAX_VERIFY_ATTEMPTS,
  };
  writeChallenges(challenges);

  const challengeCookieToken = signCookiePayload({ jti, expiresAt });
  return {
    otp,
    challengeCookieToken,
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

export async function deliverEmailOtp(input: {
  email: string;
  userName: string;
  otp: string;
}): Promise<{ delivery: "email" | "webhook" | "server-console" }> {
  const smtpUser =
    getLocalEnvValue("SMTP_USER") || getConfiguredAdminEmail();
  let smtpPass = getLocalEnvValue("SMTP_PASS");
  const smtpHost =
    getLocalEnvValue("SMTP_HOST") ||
    (smtpUser.toLowerCase().endsWith("@gmail.com") ? "smtp.gmail.com" : "");
  const smtpPort = Number(getLocalEnvValue("SMTP_PORT") || 465);
  const rawSmtpSecure = getLocalEnvValue("SMTP_SECURE");
  const smtpSecure = rawSmtpSecure
    ? rawSmtpSecure === "true"
    : smtpPort === 465;
  const fromEmail =
    getLocalEnvValue("OTP_FROM_EMAIL") ||
    smtpUser ||
    "Pujari Rolling Shutter <onboarding@resend.dev>";

  const emailSubject = "Pujari Rolling Shutter — Admin Login OTP";
  const emailText = `Hello ${input.userName},\n\nYour 6-digit email OTP to sign in to the Pujari Rolling Shutter Admin Panel is: ${input.otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.`;

  if (smtpUser && smtpPass && smtpHost) {
    // Google displays 16-char App Passwords in groups of 4 separated by spaces
    if (
      smtpHost === "smtp.gmail.com" &&
      /^[a-z0-9]{4}(\s+[a-z0-9]{4}){3}$/i.test(smtpPass)
    ) {
      smtpPass = smtpPass.replace(/\s+/g, "");
    }
    const nodemailer = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
    await transporter.sendMail({
      from: fromEmail,
      to: input.email,
      subject: emailSubject,
      text: emailText,
      html: `<div style="font-family:sans-serif;max-width:480px;padding:16px;border:1px solid #d5c3b8;border-radius:6px;">
        <h2 style="margin:0 0 8px;color:#5f3718;">Pujari Rolling Shutter &amp; Labour Works</h2>
        <p style="margin:0 0 12px;color:#1a1c1a;">Hello ${input.userName}, use the 6-digit email verification code below:</p>
        <p style="margin:16px 0;font-size:28px;font-weight:700;letter-spacing:6px;color:#5f3718;font-family:monospace;">${input.otp}</p>
        <p style="margin:0;font-size:13px;color:#51443c;">This code expires in 10 minutes. If you did not request this, ignore this email.</p>
      </div>`,
    });
    return { delivery: "email" };
  }

  const resendKey = getLocalEnvValue("RESEND_API_KEY");
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.email],
        subject: emailSubject,
        text: emailText,
      }),
    });
    if (res.ok) {
      return { delivery: "email" };
    }
    throw new Error("Failed to send OTP email via Resend.");
  }

  const webhookUrl = getLocalEnvValue("OTP_WEBHOOK_URL");
  if (webhookUrl) {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: input.email,
        channel: "email",
        userName: input.userName,
        otp: input.otp,
        expiresInMinutes: 10,
      }),
    });
    if (res.ok) {
      return { delivery: "webhook" };
    }
    throw new Error("Failed to send OTP email via webhook.");
  }

  console.info(
    `\n============================================================\n[ADMIN LOGIN OTP] Email: ${input.email} (${input.userName})\n[ADMIN OTP] Code : ${input.otp}  (valid for 10 minutes)\n============================================================\n`
  );
  return { delivery: "server-console" };
}

type VerifyChallengeResult =
  | {
      ok: true;
      jti: string;
      challenge: StoredOtpChallenge;
      challenges: Record<string, StoredOtpChallenge>;
      recordFailure: (
        msg: string,
        status?: number
      ) => { ok: false; error: string; status: number };
      consume: () => void;
    }
  | { ok: false; error: string; status: number };

function verifyStoredOtpChallenge(
  challengeCookieToken: string | undefined,
  otpInput: string
): VerifyChallengeResult {
  const decoded = verifyCookiePayload<{ jti?: string; expiresAt?: number }>(
    challengeCookieToken
  );
  if (!decoded?.jti) {
    return {
      ok: false,
      error: "OTP session expired or missing. Please request a new code.",
      status: 400,
    };
  }

  const challenges = readChallenges();
  const challenge = challenges[decoded.jti];
  const now = Math.floor(Date.now() / 1000);
  if (!challenge || challenge.expiresAt < now) {
    if (challenge) {
      delete challenges[decoded.jti];
      writeChallenges(challenges);
    }
    return {
      ok: false,
      error: "This OTP has expired. Please request a new 6-digit code.",
      status: 401,
    };
  }

  if (challenge.attemptsLeft <= 0) {
    delete challenges[decoded.jti];
    writeChallenges(challenges);
    return {
      ok: false,
      error: "Too many incorrect attempts. Please request a new OTP.",
      status: 429,
    };
  }

  const cleanOtp = otpInput.replace(/\D/g, "");
  if (cleanOtp.length !== 6) {
    return {
      ok: false,
      error: "Enter the 6-digit OTP code.",
      status: 400,
    };
  }

  const jti = decoded.jti;
  const recordFailure = (msg: string, status = 401) => {
    challenge.attemptsLeft -= 1;
    if (challenge.attemptsLeft <= 0) {
      delete challenges[jti];
    } else {
      challenges[jti] = challenge;
    }
    writeChallenges(challenges);
    return {
      ok: false as const,
      error:
        challenge.attemptsLeft > 0
          ? `${msg} (${challenge.attemptsLeft} attempt${
              challenge.attemptsLeft === 1 ? "" : "s"
            } remaining)`
          : "Maximum verification attempts reached. Request a new OTP.",
      status: challenge.attemptsLeft > 0 ? status : 429,
    };
  };

  const providedHash = hashOtp(challenge.jti, cleanOtp);
  if (!safeEqualStrings(providedHash, challenge.otpHash)) {
    return recordFailure("Incorrect OTP code.");
  }

  return {
    ok: true,
    jti,
    challenge,
    challenges,
    recordFailure,
    consume: () => {
      delete challenges[jti];
      writeChallenges(challenges);
    },
  };
}

export function verifyOtpAndTwoFactor(
  challengeCookieToken: string | undefined,
  emailOtpInput: string,
  twoFactorCodeInput?: string
):
  | {
      ok: true;
      user: AdminUserRecord;
      twoFactorVerified: boolean;
    }
  | { ok: false; error: string; status: number } {
  const verified = verifyStoredOtpChallenge(
    challengeCookieToken,
    emailOtpInput
  );
  if (!verified.ok) {
    return verified;
  }

  const { challenge, recordFailure, consume } = verified;
  const users = listAdminUsers();
  const user = users.find((u) => u.id === challenge.userId);
  if (!user || !isPrivilegedRole(user.role)) {
    consume();
    return {
      ok: false,
      error: "Account no longer has Owner or Admin access.",
      status: 403,
    };
  }

  // Enforce Second Factor (TOTP Authenticator or Backup Recovery Code) only when 2FA is active
  const twoFactorRequired = isTwoFactorAuthEnabled();
  let twoFactorVerified = !twoFactorRequired;
  if (twoFactorRequired && user.totpEnabled && user.totpSecretEncrypted) {
    const rawSecondFactor = (twoFactorCodeInput || "").trim();
    if (!rawSecondFactor) {
      return {
        ok: false,
        error:
          "Enter the 6-digit 2FA code from your Authenticator app (or an 8-character backup code).",
        status: 400,
      };
    }

    const secret = decryptSecret(user.totpSecretEncrypted);
    if (!secret) {
      return {
        ok: false,
        error: "Server failed to decrypt 2FA secret key.",
        status: 500,
      };
    }

    const totpCheck = verifyTotpToken(
      secret,
      rawSecondFactor,
      user.totpLastUsedStep
    );
    if (totpCheck.valid) {
      twoFactorVerified = true;
      const updatedUsers = users.map((u) =>
        u.id === user.id ? { ...u, totpLastUsedStep: totpCheck.usedStep } : u
      );
      writeAdminUsers(updatedUsers);
    } else {
      // Check backup recovery code
      const candidateHash = hashRecoveryCode(rawSecondFactor);
      const existingHashes = user.recoveryCodeHashes || [];
      const matchedIdx = existingHashes.findIndex((h) =>
        safeEqualStrings(h, candidateHash)
      );
      if (matchedIdx !== -1) {
        twoFactorVerified = true;
        const remainingHashes = existingHashes.filter(
          (_, idx) => idx !== matchedIdx
        );
        const updatedUsers = users.map((u) =>
          u.id === user.id ? { ...u, recoveryCodeHashes: remainingHashes } : u
        );
        writeAdminUsers(updatedUsers);
      } else {
        return recordFailure("Invalid 2FA Authenticator or backup code.");
      }
    }
  }

  // Consume Email OTP only after all checks pass
  consume();

  return {
    ok: true,
    user,
    twoFactorVerified,
  };
}

export function createAdminSessionToken(
  user: AdminUserRecord,
  twoFactorVerified: boolean
): string {
  const ttl = twoFactorVerified
    ? SESSION_TTL_SECONDS
    : SETUP_SESSION_TTL_SECONDS;
  const twoFactorEnabled =
    isTwoFactorAuthEnabled() &&
    Boolean(user.totpEnabled && user.totpSecretEncrypted);
  const payload: SessionPayload = {
    userId: user.id,
    name: user.name,
    role: user.role,
    email: normalizeEmail(user.email),
    twoFactorEnabled,
    twoFactorVerified,
    exp: Math.floor(Date.now() / 1000) + ttl,
  };
  return signCookiePayload(payload);
}

export function verifyAdminSessionToken(
  token: string | undefined
): SessionPayload | null {
  const decoded = verifyCookiePayload<Partial<SessionPayload>>(token);
  if (
    !decoded?.userId ||
    !decoded.email ||
    typeof decoded.exp !== "number" ||
    decoded.exp < Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  const user = listAdminUsers().find((u) => u.id === decoded.userId);
  if (!user || !isPrivilegedRole(user.role)) {
    return null;
  }

  if (!safeEqualStrings(normalizeEmail(user.email), normalizeEmail(decoded.email))) {
    return null;
  }

  const twoFactorRequired = isTwoFactorAuthEnabled();
  const twoFactorEnabled =
    twoFactorRequired &&
    Boolean(user.totpEnabled && user.totpSecretEncrypted);

  // If 2FA is enabled on the account, any unverified (setup-only) session cookie is invalid
  if (
    twoFactorRequired &&
    twoFactorEnabled &&
    decoded.twoFactorVerified !== true
  ) {
    return null;
  }

  return {
    userId: user.id,
    name: user.name,
    role: user.role,
    email: user.email,
    twoFactorEnabled,
    twoFactorVerified: twoFactorRequired
      ? twoFactorEnabled && decoded.twoFactorVerified === true
      : true,
    exp: decoded.exp,
  };
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export async function getFullAdminSession(): Promise<SessionPayload | null> {
  const session = await getAdminSession();
  if (!session) {
    return null;
  }
  if (
    isTwoFactorAuthEnabled() &&
    (!session.twoFactorEnabled || !session.twoFactorVerified)
  ) {
    return null;
  }
  return session;
}

export function isHttpsRequest(headers: Headers, nextUrlProtocol?: string): boolean {
  const fwdProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (fwdProto) return fwdProto === "https";
  return nextUrlProtocol === "https:";
}

export function getSessionCookieOptions(isHttps = false, shortLived = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: shortLived ? SETUP_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS,
  };
}

export function getOtpCookieOptions(isHttps = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: OTP_TTL_SECONDS,
  };
}
