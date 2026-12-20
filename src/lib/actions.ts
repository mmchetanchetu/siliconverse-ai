'use server';

import { signIn } from 'next-auth';
import { signOut } from 'next-auth/react';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { compare, hash } from 'bcryptjs';

export async function signInAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email and password are required' };
  }

  // Verify credentials directly
  const user = await db.profile.findUnique({ where: { email } });

  if (!user || !user.passwordHash) {
    return { error: 'Invalid email or password' };
  }

  const isValid = await compare(password, user.passwordHash);
  if (!isValid) {
    return { error: 'Invalid email or password' };
  }

  // Use NextAuth server-side signIn to create session
  const res = await signIn('credentials', {
    email,
    password,
    redirect: false,
  });

  if (res?.error) return { error: res.error };
  return { data: res };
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

  const res = await signIn('credentials', {
    email,
    password,
    redirect: false,
  });

  if (res?.error) return { error: res.error };
  return { data: res };
}

export async function signOutAction() {
  await signOut({ redirect: false });
}