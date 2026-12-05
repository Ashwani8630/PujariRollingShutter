import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  AdminUserRole,
  createAdminSessionToken,
  createAdminUser,
  deleteAdminUser,
  getFullAdminSession,
  getSessionCookieOptions,
  isHttpsRequest,
  listAdminUsers,
  listPublicAdminUsers,
  updateAdminUser,
} from "@/lib/admin-auth";

function parseRole(raw: unknown): AdminUserRole | null {
  if (raw === "owner" || raw === "admin" || raw === "user") {
    return raw;
  }
  return null;
}

export async function GET() {
  const session = await getFullAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    currentUser: {
      id: session.userId,
      name: session.name,
      role: session.role,
      email: session.email,
      twoFactorEnabled: session.twoFactorEnabled,
    },
    users: listPublicAdminUsers(),
  });
}

export async function POST(req: NextRequest) {
  const session = await getFullAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  let body: { name?: unknown; email?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const name = typeof body.name === "string" ? body.name : "";
  const email = typeof body.email === "string" ? body.email : "";
  const role = parseRole(body.role) ?? "user";

  const res = createAdminUser({ name, email, role });
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.error },
      { status: res.status }
    );
  }

  return NextResponse.json(
    { ok: true, user: res.user, users: res.users },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const session = await getFullAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  let body: { id?: unknown; name?: unknown; email?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const id = typeof body.id === "string" ? body.id : "";
  if (!id) {
    return NextResponse.json(
      { ok: false, error: "User id is required." },
      { status: 400 }
    );
  }

  const parsedRole =
    body.role !== undefined ? parseRole(body.role) : undefined;
  if (body.role !== undefined && !parsedRole) {
    return NextResponse.json(
      { ok: false, error: 'Role must be "owner", "admin", or "user".' },
      { status: 400 }
    );
  }

  const res = updateAdminUser({
    id,
    name: typeof body.name === "string" ? body.name : undefined,
    email: typeof body.email === "string" ? body.email : undefined,
    role: parsedRole || undefined,
    actorUserId: session.userId,
  });

  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.error },
      { status: res.status }
    );
  }

  const response = NextResponse.json({
    ok: true,
    user: res.user,
    users: res.users,
  });

  // If current user edited their own name/email/role, refresh their 2FA-verified cookie cleanly
  if (res.user.id === session.userId) {
    const fullRecord = listAdminUsers().find((u) => u.id === res.user.id);
    if (fullRecord) {
      const refreshedToken = createAdminSessionToken(fullRecord, true);
      response.cookies.set(
        ADMIN_SESSION_COOKIE,
        refreshedToken,
        getSessionCookieOptions(
          isHttpsRequest(req.headers, req.nextUrl.protocol),
          false
        )
      );
    }
  }

  return response;
}

export async function DELETE(req: NextRequest) {
  const session = await getFullAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  let id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    try {
      const body = (await req.json()) as { id?: unknown };
      if (typeof body.id === "string") {
        id = body.id;
      }
    } catch {
      // handled below
    }
  }

  if (!id) {
    return NextResponse.json(
      { ok: false, error: "User id is required." },
      { status: 400 }
    );
  }

  const res = deleteAdminUser(id, session.userId);
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.error },
      { status: res.status }
    );
  }

  return NextResponse.json({ ok: true, users: res.users });
}
