import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { needsBirthMonth } from '@repo/core/sign-up-age';
import {
  BIRTH_MONTH_PATH,
  holdsForBirthMonth,
  isPublicPath,
  isSignedOutOnly,
  safeNextPath,
  showsMaintenance,
} from '@/lib/routes';

export async function proxy(request: NextRequest) {
  if (showsMaintenance(request.nextUrl.pathname, process.env.MONI_MAINTENANCE_UNTIL)) {
    return NextResponse.rewrite(new URL('/maintenance', request.url), { status: 503 });
  }
  let response = NextResponse.next({ request });

  // A new client per request: with Fluid compute a module-level client would leak sessions.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Nothing may run between creating the client and getClaims(), or sessions drop at random.
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;

  const signedIn = Boolean(data?.claims);
  const owesBirthMonth = signedIn && needsBirthMonth(data?.claims) && holdsForBirthMonth(pathname);
  if (owesBirthMonth || (signedIn ? isSignedOutOnly(pathname) : !isPublicPath(pathname))) {
    const target = owesBirthMonth
      ? `${BIRTH_MONTH_PATH}?next=${encodeURIComponent(pathname + search)}`
      : signedIn
        ? safeNextPath(request.nextUrl.searchParams.get('next'))
        : `/login?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(new URL(target, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)'],
};
