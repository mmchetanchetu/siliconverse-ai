import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
  created,
} from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const currentUserId = (session as any).user.id;
  const { id } = params;

  try {
    const user = await db.profile.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        email: true,
        full_name: true,
        avatar_url: true,
        domain: true,
        experience_level: true,
        career_goals: true,
        subscription_tier: true,
        total_xp: true,
        current_level: true,
        current_streak: true,
        longest_streak: true,
        last_accessed: true,
        email_verified: true,
        created_at: true,
        updated_at: true,
        skill_scores: {
          include: { domain: true },
          orderBy: { score: 'desc' },
          take: 10,
        },
        certifications: {
          include: { domain: true },
          orderBy: { issued_at: 'desc' },
          take: 10,
        },
      },
    });

    if (!user) return error('NOT_FOUND', 'User not found', 404);

    return ok(user);
  } catch (err: any) {
    return internalError(`Failed to fetch user profile: ${err.message}`);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const { params: { id: targetUserId } } = params;

  // Users can only update their own profile
  if (userId !== targetUserId) return unauthorized();

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { full_name, email, domain_id, experience_level, career_goals, avatar_url, bio } = body;

  try {
    // Check if email is already taken by another user
    if (email) {
      const existingUser = await db.profile.findFirst({
        where: {
          email,
          id: { not: userId },
        },
      });
      if (existingUser) return error('VALIDATION_ERROR', 'Email already in use by another user', 409);
    }

    const user = await db.profile.update({
      where: { id: userId },
      data: {
        full_name,
        email,
        domain_id,
        experience_level,
        career_goals,
        avatar_url,
      },
      select: {
        id: true,
        full_name: true,
        email: true,
        avatar_url: true,
        domain_id: true,
        experience_level: true,
        career_goals: true,
        updated_at: true,
      },
    });

    return ok(user);
  } catch (err: any) {
    return internalError(`Failed to update profile: ${err.message}`);
  }
}
