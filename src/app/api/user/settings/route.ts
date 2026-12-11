import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const user = await db.profile.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        full_name: true,
        avatar_url: true,
        domain: true,
        experience_level: true,
        career_goals: true,
        subscription_tier: true,
        subscription_expires_at: true,
        total_xp: true,
        current_level: true,
        current_streak: true,
        longest_streak: true,
        last_accessed: true,
        email_verified: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user) return error('NOT_FOUND', 'User not found', 404);

    return ok(user);
  } catch (err: any) {
    return internalError(`Failed to fetch user profile: ${err.message}`);
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { full_name, email, domain_id, experience_level, career_goals, bio } = body;

  if (!full_name || !email) {
    return error('VALIDATION_ERROR', 'Full name and email are required', 400);
  }

  try {
    // Check if email is already taken by another user
    const existingUser = await db.profile.findFirst({
      where: { email, id: { not: userId } },
    });
    if (existingUser) return error('VALIDATION_ERROR', 'Email already in use by another user', 409);

    const updatedProfile = await db.profile.update({
      where: { id: userId },
      data: {
        full_name,
        email,
        domain_id,
        experience_level,
        career_goals,
        avatar_url: body.avatar_url || user.avatar_url, // Preserve existing avatar if not provided
      },
    });

    return ok(updatedProfile);
  } catch (err: any) {
    return internalError(`Failed to update profile: ${err.message}`);
  }
}
