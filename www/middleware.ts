import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublic = pathname === '/login' ||
                   pathname.startsWith('/api/auth') ||
                   pathname.startsWith('/_next') ||
                   pathname.startsWith('/uno-logo') ||
                   pathname === '/favicon.ico' ||
                   pathname.endsWith('.svg') ||
                   pathname.endsWith('.png') ||
                   pathname.endsWith('.ico');

  if (isPublic) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
