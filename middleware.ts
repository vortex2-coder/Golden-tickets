import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const path = request.nextUrl.pathname;
  if (!url || !key) {
    if (path.startsWith("/admin") && path !== "/admin/login") {
      return NextResponse.redirect(new URL("/admin/login?setup=1", request.url));
    }
    return response;
  }
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (path === "/admin/login" && !user) return response;
  if (!user) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  const { data: isAdmin, error: adminError } = await supabase.rpc("gr_is_active_admin");
  if (adminError || !isAdmin) {
    if (path === "/admin/login") return response;
    return NextResponse.redirect(new URL("/admin/login?access=denied", request.url));
  }
  if (path === "/admin/login") return NextResponse.redirect(new URL("/admin", request.url));

  const requiredPermission = path.startsWith("/admin/admin-managers")
    ? "admins.manage"
    : path.startsWith("/admin/settings")
      ? "settings.manage"
      : path.startsWith("/admin/funds")
        ? "funds.read"
        : path.startsWith("/admin/customers")
          ? "customers.read"
          : path.startsWith("/admin/organisers/applications")
            ? "organisers.manage"
            : path.startsWith("/admin/organisers")
              ? "organisers.read"
              : path.startsWith("/admin/events/proposals")
                ? "events.review"
                : path.startsWith("/admin/events/workflows")
                  ? "events.manage"
                  : path.startsWith("/admin/events")
                  ? "events.read"
                  : path.startsWith("/admin/notifications")
                    ? null
                    : "dashboard.read";
  if (requiredPermission) {
    const { data: allowed, error: permissionError } = await supabase.rpc("gr_has_permission", {
      p_permission: requiredPermission,
    });
    if (permissionError || !allowed) {
      return NextResponse.redirect(new URL("/admin?access=denied", request.url));
    }
  }
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
