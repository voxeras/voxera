import { NextResponse } from 'next/server';

/**
 * Blocks Next's image optimizer. The app doesn't use next/image, and the optimizer in Next 14
 * has critical advisories (see next.config). Remove after upgrading to Next 15.5.28 or later.
 */
export function middleware() {
  return new NextResponse(null, { status: 404 });
}

export const config = { matcher: ['/_next/image', '/_next/image/:path*'] };
