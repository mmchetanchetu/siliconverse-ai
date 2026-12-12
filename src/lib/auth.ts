import NextAuth, { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { db } from './db';
import { compare, hash } from 'bcryptjs';

// Require NEXTAUTH_SECRET — no default fallback for security
if (!process.env.NEXTAUTH_SECRET) {
  throw new Error('NEXTAUTH_SECRET environment variable is required');
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db) as any,
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        fullName: { label: 'Full Name', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await db.profile.findUnique({ where: { email: credentials.email } });

        if (user) {
          // Existing user — verify password (sign in)
          if (!user.passwordHash) return null;
          const isValid = await compare(credentials.password, user.passwordHash);
          if (!isValid) return null;
          return { id: user.id, email: user.email, name: user.name, image: user.image };
        }

        // New user — create account with hashed password (sign up)
        if (!credentials.fullName) return null;
        const passwordHash = await hash(credentials.password, 12);
        const newUser = await db.profile.create({
          data: {
            email: credentials.email,
            name: credentials.fullName,
            passwordHash,
          },
        });
        return {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          image: newUser.image,
        };
      },
    }),
  ],
  pages: {
    signIn: '/auth',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user) (session.user as any).id = token.id;
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  // CSRF protection is built into NextAuth
};

export { handler } from 'next-auth';

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
