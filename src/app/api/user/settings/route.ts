import { NextRequest } from 'next/server';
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
        subscription_expires_at: true,
        total_xp: true,
        current_level: true,
        current_streak: true,
        longest_streak: true,
        email_verified: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user) return error('NOT_FOUND', 'User not found', 404);

    return ok({
      ...user,
      full_name: user.name,
      domain: null,
      experience_level: null,
      career_goals: [],
    });
  } catch (err: any) {
    return internalError(`Failed to fetch user profile: ${err.message}`);
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const fullName = body.full_name ?? body.name;
  const {
    email,
    bio,
    avatar_url,
    location,
    company,
    job_title,
    years_experience,
    education_level,
    linkedin_url,
    github_url,
    website_url,
  } = body;

  if (!fullName || !email) {
    return error('VALIDATION_ERROR', 'Full name and email are required', 400);
  }

  try {
    const existingUser = await db.profile.findFirst({
      where: { email, id: { not: userId } },
    });
    if (existingUser) {
      return error('VALIDATION_ERROR', 'Email already in use by another user', 409);
    }

    const current = await db.profile.findUnique({
      where: { id: userId },
      select: { avatar_url: true },
    });

    const updatedProfile = await db.profile.update({
      where: { id: userId },
      data: {
        name: fullName,
        email,
        bio: bio ?? null,
        avatar_url: avatar_url || current?.avatar_url || null,
        location: location ?? null,
        company: company ?? null,
        job_title: job_title ?? null,
        years_experience: years_experience ?? undefined,
        education_level: education_level ?? null,
        linkedin_url: linkedin_url ?? null,
        github_url: github_url ?? null,
        website_url: website_url ?? null,
      },
    });

    return ok({ ...updatedProfile, full_name: updatedProfile.name });
  } catch (err: any) {
    return internalError(`Failed to update profile: ${err.message}`);
  }
}
