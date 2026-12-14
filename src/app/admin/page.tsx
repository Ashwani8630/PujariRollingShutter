import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import QRCode from "qrcode";
import { AdminClient } from "@/components/AdminClient";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { AdminTwoFactorSetup } from "@/components/AdminTwoFactorSetup";
import {
  beginTwoFactorSetup,
  getAdminSession,
  isTwoFactorAuthEnabled,
} from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: "Owner Admin — Pujari Rolling Shutter & Labour Works",
  description:
    "Manage workshop product catalog, categories, users and roles, 2FA security, contact number, and incoming customer inquiries.",
};

async function AdminGate() {
  await connection();
  const twoFactorActive = isTwoFactorAuthEnabled();
  const session = await getAdminSession();
  if (!session) {
    return <AdminLoginForm twoFactorPaused={!twoFactorActive} />;
  }

  if (
    twoFactorActive &&
    (!session.twoFactorEnabled || !session.twoFactorVerified)
  ) {
    const setup = beginTwoFactorSetup(session.userId);
    let initialQrDataUrl: string | null = null;
    let initialSecret = "";
    if (setup.ok) {
      initialSecret = setup.secret;
      initialQrDataUrl = await QRCode.toDataURL(setup.otpauthUrl, {
        width: 220,
        margin: 2,
        color: { dark: "#1A1C1A", light: "#FFFFFF" },
      });
    }
    return (
      <AdminTwoFactorSetup
        email={session.email}
        userName={session.name}
        role={session.role}
        initialQrDataUrl={initialQrDataUrl}
        initialSecret={initialSecret}
      />
    );
  }

  return (
    <AdminClient
      currentUser={{
        id: session.userId,
        name: session.name,
        role: session.role,
        email: session.email,
        twoFactorEnabled: session.twoFactorEnabled,
      }}
      twoFactorPaused={!twoFactorActive}
      sessionExpiresAt={session.exp}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-mono text-mono-md">
          Verifying workshop session...
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
