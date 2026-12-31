import { NextRequest, NextResponse } from "next/server";
import { createUser, getSessionUser } from "@/lib/auth";
import { audit, isUniqueConstraintError } from "@/lib/db";
import { canAccessAdministration, ROLES } from "@/lib/options";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  if (!canAccessAdministration(user.role)) {
    return NextResponse.json(
      { error: "Only Administrator or Risk users can access configuration." },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = ROLES.includes(body.role as (typeof ROLES)[number])
    ? (body.role as string)
    : "";

  if (!username) {
    return NextResponse.json(
      { error: "Username is required." },
      { status: 400 },
    );
  }
  if (password.length < 12) {
    return NextResponse.json(
      { error: "Use a password of at least 12 characters." },
      { status: 400 },
    );
  }
  if (!role) {
    return NextResponse.json(
      { error: "Select a valid role." },
      { status: 400 },
    );
  }

  try {
    await createUser(username, password, role);
    await audit(user.username, "CREATE_USER", "user", username, role);
    return NextResponse.json(
      {
        message:
          "User created. Communicate credentials securely and require a password change in the production identity system.",
      },
      { status: 201 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "Username already exists." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Could not create the user." },
      { status: 500 },
    );
  }
}
