import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError, created } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status'); // active, completed, paused
  const domain = searchParams.get('domain');
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [roadmaps, total] = await Promise.all([
      db.roadmaps.findMany({
        where: {
          user_id: userId,
          status: status || undefined,
          domain_id: domain || undefined,
        },
        include: {
          domain: true,
          nodes: {
            include: { topic: true },
            orderBy: { order_index: 'asc' },
          },
        },
        orderBy: { updated_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.roadmaps.count({
        where: {
          user_id: userId,
          status: status || undefined,
          domain_id: domain || undefined,
        },
      }),
    ]);

    return ok({
      roadmaps,
      meta: {
        count: roadmaps.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch roadmaps: ${err.message}`);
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

  const { title, domain_id, experience_level, career_goal, topics = [], ai_generated = true } = body;

  if (!title || !domain_id || !experience_level) {
    return error('VALIDATION_ERROR', 'title, domain_id, and experience_level are required', 400);
  }

  try {
    const domain = await db.domain.findUnique({
      where: { id: domain_id },
    });
    if (!domain) return error('NOT_FOUND', 'Domain not found', 404);

    const roadmap = await db.roadmaps.create({
      data: {
        user_id: userId,
        title,
        domain_id,
        experience_level,
        career_goal,
        ai_generated,
        status: 'active',
      },
      include: {
        domain: true,
        nodes: {
          include: { topic: true },
          orderBy: { order_index: 'asc' },
        },
      },
    });

    return created(roadmap);
  } catch (err: any) {
    return internalError(`Failed to create roadmap: ${err.message}`);
  }
}
