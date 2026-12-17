import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/dashboard-auth";

// Everything under /admin is behind the shop password. The guard lives in
// the proxy rather than in each page so a new admin route is protected by
// default — forgetting to add a check is how customer data gets published.
export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The login page and the endpoint that signs you in must stay reachable,
  // or there is no way to get a session in the first place.
  if (pathname === "/admin/login" || pathname === "/api/admin/login") {
    return NextResponse.next();
  }

  const password = process.env.DASHBOARD_PASSWORD?.trim() ?? "";
  const cookie = request.cookies.get(SESSION_COOKIE)?.value;

  if (await verifySession(cookie, password)) {
    return NextResponse.next();
  }

  // API routes get a status they can act on; pages get sent to the login
  // form, remembering where the person was trying to go.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const login = new URL("/admin/login", request.url);
  if (pathname !== "/admin") login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}
