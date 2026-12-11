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

  const userId = (session as any).user.id;
  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [badges, total] = await Promise.all([
      db.user_badges.findMany({
        where: { user_id: userId },
        include: { badge: true },
        orderBy: { earned_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.user_badges.count({ where: { user_id: userId } }),
    ]);

    return ok({
      badges,
      meta: {
        count: badges.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch badges: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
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

  const { badge_id } = body;

  if (!badge_id) {
    return error('VALIDATION_ERROR', 'badge_id is required', 400);
  }

  try {
    // Verify badge exists
    const badge = await db.badges.findUnique({ where: { id: badge_id } });
    if (!badge) return error('NOT_FOUND', 'Badge not found', 404);

    // Check if user already has this badge
    const existing = await db.user_badges.findUnique({
      where: { user_id_badge_id: { user_id: userId, badge_id } },
    });
    if (existing) return error('ALREADY_EXISTS', 'User already has this badge', 409);

    // Award badge
    const userBadge = await db.user_badges.create({
      data: {
        user_id: userId,
        badge_id,
      },
      include: { badge: true },
    });

    return created(userBadge);
  } catch (err: any) {
    return internalError(`Failed to award badge: ${err.message}`);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const userBadge = await db.user_badges.findUnique({
      where: { id: params.id },
    });
    if (!userBadge) return error('NOT_FOUND', 'Badge not found', 404);
    if (userBadge.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    await db.user_badges.delete({ where: { id: params.id } });
    return ok({ message: 'Badge removed successfully' });
  } catch (err: any) {
    return internalError(`Failed to remove badge: ${err.message}`);
  }
}
