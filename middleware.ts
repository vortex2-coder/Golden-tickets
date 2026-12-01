import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    if (request.nextUrl.pathname !== "/admin/login") return NextResponse.redirect(new URL("/admin/login?setup=1", request.url));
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
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return NextResponse.json({ error: "Unable to verify the administrator session." }, { status: 503 });
  const path = request.nextUrl.pathname;
  if (path === "/admin/login" && user) return NextResponse.redirect(new URL("/admin", request.url));
  if (path === "/admin/login") return response;
  if (!user) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const { data: activeAdmin, error: profileError } = await supabase.rpc("gr_is_active_admin");
  if (profileError) return NextResponse.json({ error: "Unable to verify administrator access." }, { status: 503 });
  if (!activeAdmin) return response;

  if (path.startsWith("/admin/admin-managers")) {
    const { data: isSuperAdmin, error } = await supabase.rpc("gr_is_super_admin");
    if (error) return NextResponse.json({ error: "Unable to verify administrator permissions." }, { status: 503 });
    if (!isSuperAdmin) return NextResponse.redirect(new URL("/admin?denied=1", request.url));
  } else {
    const permission = path.startsWith("/admin/events/workflows") ? "events.assign"
      : path.startsWith("/admin/events") ? "events.create"
      : path.startsWith("/admin/organisers") ? "organisers.manage"
      : path.startsWith("/admin/customers") ? "customers.read"
      : path.startsWith("/admin/funds") ? "funds.read"
      : path.startsWith("/admin/settings") ? "settings.manage"
      : null;
    if (permission) {
      const { data: allowed, error } = await supabase.rpc("gr_has_permission", { required_permission: permission });
      if (error) return NextResponse.json({ error: "Unable to verify administrator permissions." }, { status: 503 });
      if (!allowed) return NextResponse.redirect(new URL("/admin?denied=1", request.url));
    }
  }
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
