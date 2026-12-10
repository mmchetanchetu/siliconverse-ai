'use server';

import { signIn, signOut } from 'next-auth/react';
import { authOptions } from '@/lib/auth';
import { getServerSession } from 'next-auth';

export async function signUp(formData: FormData) {
  // NextAuth credentials provider handles registration via signIn callback
  // In this free demo, signup = sign in with credentials (auto-creates user if not exists via PrismaAdapter)
  return { error: 'Use Sign In to create/access your account.' };
}

export async function signInAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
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
