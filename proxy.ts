import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Keeps the Supabase session cookie fresh and sends logged-out visitors from
 * member pages to sign-up. This is only a quick first check: every page and
 * action checks the session again with the Auth server.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isMemberPage =
    /^\/(onboarding|discover|likes|chats|profile|u|settings|premium|verify|restore|admin)(\/|$)/.test(
      request.nextUrl.pathname,
    );

  if (isMemberPage) {
    // Member pages are private: never indexed, never cached by the browser.
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
    if (!data?.claims) {
      const signup = new URL("/signup", request.url);
      const redirect = NextResponse.redirect(signup);
      for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
      return redirect;
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/onboarding/:path*",
    "/discover/:path*",
    "/likes/:path*",
    "/chats/:path*",
    "/profile/:path*",
    "/u/:path*",
    "/settings/:path*",
    "/premium/:path*",
    "/verify/:path*",
    "/restore/:path*",
    "/admin/:path*",
    "/signup/:path*",
    "/blocked",
  ],
};
