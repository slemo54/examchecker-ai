import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: { signIn: '/login' },
});

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/analytics/:path*',
    '/templates/:path*',
    '/upload/:path*',
    '/scans/:path*',
  ],
};
