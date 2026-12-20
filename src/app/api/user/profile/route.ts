import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

const PROFILE_FIELDS = {
  id: true,
  email: true,
  name: true,
  avatar_url: true,
  bio: true,
  location: true,
  company: true,
  job_title: true,
  years_experience: true,
  education_level: true,
  linkedin_url: true,
  github_url: true,
  website_url: true,
  subscription_tier: true,
  total_xp: true,
  current_level: true,
  current_streak: true,
  longest_streak: true,
  theme: true,
  language: true,
  email_notifications: true,
  push_notifications: true,
  created_at: true,
  updated_at: true,
} as const;

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  try {
    const user = await db.profile.findUnique({
      where: { id: userId },
      select: PROFILE_FIELDS,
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

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const name = typeof body.full_name === 'string' ? body.full_name.trim() : typeof body.name === 'string' ? body.name.trim() : undefined;
  if (name !== undefined && name.length === 0) {
    return error('VALIDATION_ERROR', 'Full name cannot be empty', 400);
  }

  const nullableString = (value: unknown) =>
    value === undefined ? undefined : typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

  try {
    const data: Record<string, any> = {};
    if (name !== undefined) data.name = name;
    for (const key of ['bio', 'location', 'company', 'job_title', 'linkedin_url', 'github_url', 'website_url', 'avatar_url', 'theme', 'language']) {
      if (key in body) data[key] = nullableString(body[key]);
    }
    if (typeof body.email_notifications === 'boolean') data.email_notifications = body.email_notifications;
    if (typeof body.push_notifications === 'boolean') data.push_notifications = body.push_notifications;

    const user = await db.profile.update({
      where: { id: userId },
      data,
      select: PROFILE_FIELDS,
    });
    return ok(user);
  } catch (err: any) {
    return internalError(`Failed to update profile: ${err.message}`);
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  if (body?.confirm_delete !== true) {
    return error('VALIDATION_ERROR', 'Confirm deletion by setting confirm_delete to true', 400);
  }

  try {
    // Delete child records that may not cascade, then the profile itself.
    await db.interviewQuestion.deleteMany({ where: { interview: { user_id: userId } } });
    await db.interview.deleteMany({ where: { user_id: userId } });
    await db.communityVote.deleteMany({ where: { user_id: userId } });
    await db.communityComment.deleteMany({ where: { user_id: userId } });
    await db.communityPost.deleteMany({ where: { user_id: userId } });
    await db.profile.delete({ where: { id: userId } });
    return ok({ message: 'Account deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete account: ${err.message}`);
  }
}
