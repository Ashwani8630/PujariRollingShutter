"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  ShieldCheck,
  Store,
} from "lucide-react";

export function AdminTwoFactorSetup({
  email,
  userName,
  role,
  initialQrDataUrl = null,
  initialSecret = "",
}: {
  email: string;
  userName: string;
  role: string;
  initialQrDataUrl?: string | null;
  initialSecret?: string;
}) {
  const router = useRouter();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(initialQrDataUrl);
  const [secret, setSecret] = useState(initialSecret);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [loadingSetup, setLoadingSetup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const codeInputId = useId();

  async function regenerateSetupKey() {
    setLoadingSetup(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/2fa/setup", { method: "POST" });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        secret?: string;
        qrDataUrl?: string;
      };
      if (!res.ok || !data.ok || !data.qrDataUrl || !data.secret) {
        setError(data.error || "Could not initialize 2FA setup.");
        return;
      }
      setQrDataUrl(data.qrDataUrl);
      setSecret(data.secret);
    } catch {
      setError("Network error while preparing 2FA QR code.");
    } finally {
      setLoadingSetup(false);
    }
  }

  async function handleConfirm2fa(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const clean = code.replace(/\D/g, "");
    if (clean.length !== 6) {
      setError("Enter the 6-digit code shown in your Authenticator app.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ totpCode: clean }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        recoveryCodes?: string[];
      };
      if (!res.ok || !data.ok || !data.recoveryCodes) {
        setError(data.error || "Invalid Authenticator code.");
        return;
      }
      setRecoveryCodes(data.recoveryCodes);
    } catch {
      setError("Network error while activating 2FA.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  async function copyText(val: string, kind: "secret" | "backup") {
    try {
      await navigator.clipboard.writeText(val);
      if (kind === "secret") {
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2000);
      } else {
        setCopiedBackup(true);
        setTimeout(() => setCopiedBackup(false), 2000);
      }
    } catch {
      // Clipboard fallback ignored cleanly
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="border-b border-light-outline-variant bg-light-surface">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-sm md:py-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              PR
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md text-light-on-surface truncate">
                Pujari Rolling Shutter
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                Mandatory 2FA Setup
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <Link
              href="/"
              className="min-h-[42px] inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
            >
              <Store className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Catalog</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[42px] inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container font-label text-label-md"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-gutter-md py-gutter-lg md:py-gutter-xl">
        <section
          aria-labelledby="setup-2fa-heading"
          className="w-full max-w-lg rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg sm:p-gutter-xl shadow-lg flex flex-col gap-gutter-lg"
        >
          <div className="flex items-start gap-gutter-md">
            <div className="w-11 h-11 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                {userName} ({role}) · {email}
              </p>
              <h1
                id="setup-2fa-heading"
                className="font-headline text-headline-md text-light-on-surface"
              >
                {recoveryCodes
                  ? "Save Your 2FA Backup Codes"
                  : "Enable 2FA Authenticator App"}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {recoveryCodes
                  ? "Two-Factor Authentication is now active. Store these single-use backup codes safely in case you lose your phone."
                  : "2FA is required so nobody else can access your Admin Panel even with your email. Scan this QR code in Google Authenticator, Microsoft Authenticator, or Apple Passwords."}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-sm border border-light-error bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
            >
              <AlertTriangle
                className="w-4 h-4 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span className="font-body text-body-sm">{error}</span>
            </div>
          )}

          {recoveryCodes ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-md border border-light-secondary bg-light-secondary-container text-light-on-secondary-container p-gutter-md flex items-center gap-gutter-sm">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">
                  2FA enabled! Every future sign-in requires both Email OTP and
                  Authenticator code.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm p-gutter-md rounded-sm border border-light-outline-variant bg-light-surface-container-low">
                {recoveryCodes.map((c) => (
                  <code
                    key={c}
                    className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-center font-mono text-mono-md text-light-on-surface"
                  >
                    {c}
                  </code>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void copyText(recoveryCodes.join("\n"), "backup")}
                className="min-h-[42px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container"
              >
                {copiedBackup ? (
                  <Check className="w-4 h-4 text-light-secondary" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedBackup ? "Copied Backup Codes" : "Copy All Backup Codes"}
              </button>

              <button
                type="button"
                onClick={() => router.refresh()}
                className="w-full min-h-[46px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
              >
                Continue to Admin Dashboard
              </button>
            </div>
          ) : loadingSetup ? (
            <div className="py-gutter-xl text-center font-mono text-mono-md text-light-on-surface-variant">
              Generating 2FA Authenticator QR code...
            </div>
          ) : (
            <form
              onSubmit={handleConfirm2fa}
              className="flex flex-col gap-gutter-md"
            >
              {qrDataUrl && (
                <div className="flex flex-col items-center gap-gutter-sm p-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-low">
                  <div className="bg-white p-2 rounded-sm border border-light-outline-variant">
                    <Image
                      src={qrDataUrl}
                      alt="2FA Authenticator QR Code"
                      width={200}
                      height={200}
                      unoptimized
                    />
                  </div>
                  <div className="w-full flex flex-col gap-1">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant text-center">
                      Or enter setup key manually:
                    </span>
                    <div className="flex items-center justify-center gap-gutter-xs">
                      <code className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface break-all">
                        {secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(secret, "secret")}
                        aria-label="Copy setup key"
                        className="min-h-[34px] inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm"
                      >
                        {copiedSecret ? (
                          <Check className="w-3.5 h-3.5 text-light-secondary" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedSecret ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor={codeInputId}
                  className="font-label text-label-md text-light-on-surface"
                >
                  Enter 6-digit code from Authenticator app{" "}
                  <span aria-hidden="true">*</span>
                </label>
                <div className="relative flex items-center">
                  <KeyRound
                    className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={codeInputId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoFocus
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="••••••"
                    className="w-full min-h-[48px] pl-10 pr-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[20px] tracking-[0.35em] text-center focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-60"
              >
                {submitting ? "Activating 2FA..." : "Verify & Activate 2FA"}
              </button>

              <button
                type="button"
                disabled={loadingSetup || submitting}
                onClick={() => void regenerateSetupKey()}
                className="w-full min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md disabled:opacity-60"
              >
                Generate New Setup Key
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
