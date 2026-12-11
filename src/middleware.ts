import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth({
  callbacks: {
    authorized: ({ token, req }) => {
      const { pathname } = req.nextUrl;
      
      // Allow public routes
      const publicRoutes = ['/auth', '/api/auth', '/api/domains', '/api/questions', '/api/topics', '/api/content'];
      if (publicRoutes.some(p => pathname.startsWith(p))) {
        return true;
      }
      
      // Require authentication for everything else
      return !!token;
    },
  },
});

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/ai-assistant/:path*',
    '/interviews/:path*',
    '/roadmaps/:path*',
    '/progress/:path*',
    '/resume/:path*',
    '/certifications/:path*',
    '/settings/:path*',
    '/layout/:path*',
    '/community/:path*',
    '/design-verification/:path*',
  ],
};
