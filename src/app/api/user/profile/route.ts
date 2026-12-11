import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
} from '@/lib/api-response';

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
        email_verification_token: true,
        email_verification_expires: true,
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

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { full_name, email, domain_id, experience_level, career_goals, avatar_url } = body;

  if (!full_name || !email) {
    return error('VALIDATION_ERROR', 'Full name and email are required', 400);
  }

  try {
    // Check if email is already taken by another user
    const existingUser = await db.profile.findFirst({
      where: {
        email: email,
        id: { not: userId },
      },
    });

    if (existingUser) {
      return error('VALIDATION_ERROR', 'Email already in use by another user', 409);
    }

    const user = await db.profile.update({
      where: { id: userId },
      data: {
        full_name,
        email,
        domain_id: domain_id || null,
        experience_level: experience_level || null,
        career_goals: career_goals ? career_goals : undefined,
        avatar_url: avatar_url || null,
      },
    });

    return ok(user);
  } catch (err: any) {
    return internalError(`Failed to update profile: ${err.message}`);
  }
}

export async function DELETE(
  req: NextRequest,
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { confirm_delete } = body;

  if (confirm_delete !== true) {
    return error('VALIDATION_ERROR', 'Confirm deletion by setting confirm_delete to true', 400);
  }

  try {
    // Delete user's related data first
    await db.user_progress.deleteMany({ where: { user_id: userId } });
    await db.skill_scores.deleteMany({ where: { user_id: userId } });
    await db.interview_questions.deleteMany({ where: { interview_id: { in: await db.interviews.findMany({ where: { user_id } }).then(i => i.map((i) => i.id)) } } });
    await db.interviews.deleteMany({ where: { user_id: userId } });
    await db.certifications.deleteMany({ where: { user_id: userId } });
    await db.certifications.deleteMany({ where: { user_id: userId } });
    await db.resume_analyses.deleteMany({ where: { resume_id: { in: await db.resumes.findMany({ where: { user_id } }).then((rs) => rs.map((r) => r.id)) } } });
    await db.resumes.deleteMany({ where: { user_id: userId } });
    await db.community_votes.deleteMany({ where: { user_id: userId } });
    await db.community_comments.deleteMany({ where: { user_id: userId } });
    await db.community_posts.deleteMany({ where: { user_id: userId } });
    await db.certifications.deleteMany({ where: { user_id: userId } });
    await db.user_badges.deleteMany({ where: { user_id: userId } });
    await db.community_votes.deleteMany({ where: { user_id: userId } });
    await db.community_comments.deleteMany({ where: { user_id: userId } });
    await db.community_posts.deleteMany({ where: { user_id: userId } });
    await db.bookmarks.deleteMany({ where: { user_id: userId } });
    await db.user_progress.deleteMany({ where: { user_id: userId } });
    await db.skill_scores.deleteMany({ where: { user_id: userId } });
    await db.interview_questions.deleteMany({ where: { interview_id: { in: await db.interviews.findMany({ where: { user_id } }).then(i => i.map((q) => q.id)) } } });
    await db.interviews.deleteMany({ where: { user_id: userId } });

    await db.profile.delete({
      where: { id: userId },
    });

    return ok({ message: 'Account deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete account: ${err.message}`);
  }
}
