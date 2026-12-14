"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Store,
} from "lucide-react";

type LoginStep = "email" | "verify";

interface OtpChallengeInfo {
  email: string;
  userName: string;
  role: string;
  requiresTotp: boolean;
  delivery: "email" | "webhook" | "server-console";
}

export function AdminLoginForm({
  twoFactorPaused = true,
}: {
  twoFactorPaused?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<LoginStep>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [challenge, setChallenge] = useState<OtpChallengeInfo | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailInputId = useId();
  const otpInputId = useId();
  const totpInputId = useId();

  useEffect(() => {
    if (step !== "verify" || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  const trimmedEmail = email.trim().toLowerCase();
  const isEmailInvalid = Boolean(
    touched &&
      (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))
  );

  async function requestEmailOtp(targetEmail: string) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        email?: string;
        userName?: string;
        role?: string;
        requiresTotp?: boolean;
        expiresInSeconds?: number;
        delivery?: "email" | "webhook" | "server-console";
      };
      if (!res.ok || !data.ok || !data.email) {
        setError(data.error || "Could not send verification OTP to this email.");
        return;
      }
      setChallenge({
        email: data.email,
        userName: data.userName || "Admin",
        role: data.role || "admin",
        requiresTotp: Boolean(data.requiresTotp),
        delivery: data.delivery || "email",
      });
      setOtp("");
      setTotpCode("");
      setSecondsLeft(data.expiresInSeconds || 600);
      setStep("verify");
    } catch {
      setError("Network error while sending Email OTP. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTouched(true);
    setError(null);

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid authorized Admin/Owner email address.");
      return;
    }

    await requestEmailOtp(trimmedEmail);
  }

  async function handleVerifySubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanOtp = otp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setError(
        challenge?.delivery === "server-console"
          ? "Enter the 6-digit OTP shown in your npm run dev terminal."
          : "Enter the 6-digit OTP sent to your email."
      );
      return;
    }

    if (challenge?.requiresTotp && !totpCode.trim()) {
      setError(
        "Enter the 6-digit 2FA code from your Authenticator app (or backup code)."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          otp: cleanOtp,
          ...(challenge?.requiresTotp ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Verification failed. Please check your codes.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while verifying login. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, "0");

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
                {twoFactorPaused
                  ? "Email OTP Admin Verification"
                  : "2FA Email Admin Verification"}
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[44px] rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 ease-state-change shrink-0"
          >
            <Store className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span className="font-label text-label-md">
              <span className="sm:hidden">Catalog</span>
              <span className="hidden sm:inline">Back to Customer Catalog</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-gutter-md py-gutter-lg md:py-gutter-xl">
        <section
          aria-labelledby="admin-login-heading"
          className="w-full max-w-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg sm:p-gutter-xl shadow-lg flex flex-col gap-gutter-lg"
        >
          <div className="flex items-start gap-gutter-md">
            <div className="w-11 h-11 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              {step === "email" ? (
                <Lock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                {twoFactorPaused
                  ? "Email OTP Auth (2FA Paused)"
                  : "Email OTP + 2FA Protected"}
              </p>
              <h1
                id="admin-login-heading"
                className="font-headline text-headline-md text-light-on-surface"
              >
                {step === "email"
                  ? "Admin / Owner Sign In"
                  : twoFactorPaused
                  ? "Verify Email OTP"
                  : "Verify Email OTP & 2FA"}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {step === "email"
                  ? twoFactorPaused
                    ? "Enter your authorized Admin/Owner email address to sign in with a 6-digit Email OTP."
                    : "Enter your authorized Admin/Owner email address to verify via 6-digit OTP and 2FA."
                  : challenge?.delivery === "server-console"
                  ? `SMTP is not configured in .env.local yet — check your "npm run dev" terminal for the 6-digit OTP${
                      challenge.requiresTotp
                        ? " and enter your 2FA Authenticator code."
                        : twoFactorPaused
                        ? "."
                        : ". You will pair 2FA next."
                    }`
                  : challenge?.requiresTotp
                  ? `Enter the 6-digit OTP sent to ${challenge.email} AND your 2FA Authenticator code.`
                  : twoFactorPaused
                  ? `Enter the 6-digit OTP sent to ${challenge?.email} to open the Admin Panel.`
                  : `Enter the 6-digit OTP sent to ${challenge?.email}. First-time sign-in requires pairing 2FA next.`}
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

          {step === "email" ? (
            <form
              key="email-form"
              onSubmit={handleEmailSubmit}
              noValidate
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor={emailInputId}
                  className="font-label text-label-md text-light-on-surface"
                >
                  Admin / Owner Email <span aria-hidden="true">*</span>
                </label>
                <div className="relative flex items-center">
                  <Mail
                    className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={emailInputId}
                    name="email"
                    type="email"
                    inputMode="email"
                    required
                    autoFocus
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="send"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setTouched(true)}
                    aria-invalid={isEmailInvalid}
                    placeholder="owner@pujariworks.in"
                    className="w-full min-h-[46px] pl-10 pr-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-gutter-xs w-full min-h-[46px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-120 ease-state-change disabled:opacity-60"
              >
                {submitting ? "Sending Email OTP..." : "Send Email OTP"}
              </button>
            </form>
          ) : (
            <form
              key="verify-form"
              onSubmit={handleVerifySubmit}
              noValidate
              className="flex flex-col gap-gutter-md"
            >
              {challenge?.delivery === "server-console" && (
                <div className="rounded-sm border border-light-outline-variant bg-light-surface-variant px-gutter-md py-gutter-sm flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    No email was sent to Gmail (SMTP is not set in .env.local)
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Check your{" "}
                    <code className="font-mono text-mono-sm">npm run dev</code>{" "}
                    terminal for{" "}
                    <code className="font-mono text-mono-sm">
                      [ADMIN LOGIN OTP] Code
                    </code>
                    , or add{" "}
                    <code className="font-mono text-mono-sm">SMTP_USER</code>{" "}
                    and a 16-char Gmail App Password as{" "}
                    <code className="font-mono text-mono-sm">SMTP_PASS</code> in{" "}
                    <code className="font-mono text-mono-sm">.env.local</code>.
                  </span>
                </div>
              )}

              <div className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {challenge?.delivery === "server-console"
                      ? "OTP logged in server terminal (SMTP not set)"
                      : "Email OTP dispatched to"}
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface truncate">
                    {challenge?.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError(null);
                    setOtp("");
                    setTotpCode("");
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Change
                </button>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <label
                    htmlFor={otpInputId}
                    className="font-label text-label-md text-light-on-surface"
                  >
                    {twoFactorPaused
                      ? "Email OTP (6 digits)"
                      : "1. Email OTP (6 digits)"}{" "}
                    <span aria-hidden="true">*</span>
                  </label>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {secondsLeft > 0 ? `Expires ${mm}:${ss}` : "OTP expired"}
                  </span>
                </div>
                <div className="relative flex items-center">
                  <KeyRound
                    className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={otpInputId}
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoFocus
                    enterKeyHint={challenge?.requiresTotp ? "next" : "done"}
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="Type 6-digit code"
                    className="w-full min-h-[48px] pl-10 pr-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[20px] tracking-[0.35em] text-center placeholder:tracking-normal placeholder:text-body-md placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </div>

              {challenge?.requiresTotp && (
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor={totpInputId}
                    className="font-label text-label-md text-light-on-surface"
                  >
                    2. 2FA Authenticator Code (or Backup Code){" "}
                    <span aria-hidden="true">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <Smartphone
                      className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id={totpInputId}
                      name="totpCode"
                      type="text"
                      autoComplete="one-time-code"
                      required
                      enterKeyHint="done"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.slice(0, 12))}
                      placeholder="6-digit app code or XXXX-XXXX"
                      className="w-full min-h-[48px] pl-10 pr-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] tracking-wider text-center focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || secondsLeft === 0}
                className="w-full min-h-[46px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-120 ease-state-change disabled:opacity-60"
              >
                {submitting
                  ? "Verifying..."
                  : challenge?.requiresTotp
                  ? "Verify OTP + 2FA & Sign In"
                  : twoFactorPaused
                  ? "Verify Email OTP & Sign In"
                  : "Verify Email OTP & Setup 2FA"}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void requestEmailOtp(challenge?.email || trimmedEmail)}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Resend Email OTP
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
