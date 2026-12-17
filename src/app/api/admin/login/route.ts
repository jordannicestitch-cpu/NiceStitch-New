import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSession,
  dashboardConfigured,
  timingSafeEqual,
} from "@/lib/dashboard-auth";

export async function POST(request: Request) {
  if (!dashboardConfigured()) {
    console.error(
      "Dashboard sign-in attempted but DASHBOARD_PASSWORD is unset or under 12 characters.",
    );
    return NextResponse.json(
      { error: "The dashboard isn't set up yet." },
      { status: 503 },
    );
  }

  let submitted = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    submitted = typeof body.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json({ error: "Could not read the form." }, { status: 400 });
  }

  const password = process.env.DASHBOARD_PASSWORD?.trim() ?? "";
  if (!timingSafeEqual(submitted, password)) {
    // Deliberately vague, and deliberately not logging the attempt's value.
    return NextResponse.json({ error: "That password isn't right." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: await createSession(password),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
