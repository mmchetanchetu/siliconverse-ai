'use server';

import { signIn, signOut } from 'next-auth/react';
import { authOptions } from '@/lib/auth';
import { getServerSession } from 'next-auth';

export async function signUp(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const fullName = formData.get('full_name') as string;

  if (!email || !password || !fullName) {
    return { error: 'Email, password, and full name are required' };
  }

  const res = await signIn('credentials', {
    email,
    password,
    fullName,
    redirect: false,
  });
  if (res?.error) return { error: res.error };
  return { data: res };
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
