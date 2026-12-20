'use server';

import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { compare, hash } from 'bcryptjs';
import { SignJWT } from 'jose';
import { redirect } from 'next/navigation';

const SECRET = process.env.NEXTAUTH_SECRET;

if (!SECRET) {
  throw new Error('NEXTAUTH_SECRET environment variable is required');
}

async function createSession(userId: string, email: string, name: string) {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  const secret = new TextEncoder().encode(SECRET);

  const token = await new SignJWT({ sub: userId, email, name })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set('next-auth.session-token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function signInAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email and password are required' };
  }

  const user = await db.profile.findUnique({ where: { email } });

  if (!user || !user.passwordHash) {
    return { error: 'Invalid email or password' };
  }

  const isValid = await compare(password, user.passwordHash);
  if (!isValid) {
    return { error: 'Invalid email or password' };
  }

  await createSession(user.id, user.email, user.name || '');
  return { success: true };
}

export async function signUp(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const fullName = formData.get('full_name') as string;

  if (!email || !password || !fullName) {
    return { error: 'Email, password, and full name are required' };
  }

  const existingUser = await db.profile.findUnique({ where: { email } });
  if (existingUser) {
    return { error: 'Email already registered' };
  }

  const passwordHash = await hash(password, 12);
  const newUser = await db.profile.create({
    data: {
      email,
      name: fullName,
      passwordHash,
    },
  });

  await createSession(newUser.id, newUser.email, newUser.name || '');
  return { success: true };
}

export async function signOutAction() {
  const cookieStore = await cookies();
  cookieStore.delete('next-auth.session-token');
}