'use server';

import { db } from '@/lib/db';
import { hash } from 'bcryptjs';

/**
 * Creates a new user account. The client then signs in through NextAuth's
 * credentials flow so the session cookie is issued by NextAuth itself.
 */
export async function registerUser(formData: FormData): Promise<{ success?: boolean; error?: string }> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const fullName = String(formData.get('full_name') ?? '').trim();

  if (!email || !password || !fullName) {
    return { error: 'Email, password, and full name are required' };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address' };
  }

  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters' };
  }

  try {
    const existing = await db.profile.findUnique({ where: { email } });
    if (existing) {
      return { error: 'Email already registered. Please sign in instead.' };
    }

    const passwordHash = await hash(password, 12);
    await db.profile.create({
      data: {
        email,
        name: fullName,
        passwordHash,
      },
    });

    return { success: true };
  } catch (error) {
    console.error('registerUser failed:', error);
    return { error: 'Unable to create account right now. Please try again in a moment.' };
  }
}
