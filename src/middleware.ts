import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth({
  callbacks: {
    authorized: ({ token, req }) => {
      const { pathname } = req.nextUrl;
      if (
        pathname.startsWith('/dashboard') ||
        pathname.startsWith('/ai-assistant') ||
        pathname.startsWith('/interviews') ||
        pathname.startsWith('/roadmaps') ||
        pathname.startsWith('/analytics') ||
        pathname.startsWith('/profile') ||
        pathname.startsWith('/certifications')
      ) {
        return !!token;
      }
      return true;
    },
  },
});

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/ai-assistant/:path*',
    '/interviews/:path*',
    '/roadmaps/:path*',
    '/analytics/:path*',
    '/profile/:path*',
    '/certifications/:path*',
  ],
};
