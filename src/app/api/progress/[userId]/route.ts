import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
} from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { userId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const requestedUserId = params.userId;

  // Users can only view their own progress unless they're an admin
  if (userId !== requestedUserId && (session as any).subscription_tier !== 'enterprise') {
    return unauthorized();
  }

  try {
    const [progress, skillScores, interviews] = await Promise.all([
      db.userProgress.findMany({
        where: { user_id: requestedUserId },
        include: { topic: { include: { domain: true } } },
        orderBy: { updated_at: 'desc' },
        take: 50,
      }),
      db.skillScore.findMany({
        where: { user_id: requestedUserId },
        include: { domain: true },
        orderBy: { score: 'desc' },
      }),
      db.interview.findMany({
        where: { user_id: requestedUserId },
        select: {
          id: true,
          domain_id: true,
          experience_level: true,
          total_score: true,
          started_at: true,
          completed_at: true,
        },
        orderBy: { started_at: 'desc' },
        take: 10,
      }),
    ]);

    return ok({
      progress: progress.map((p) => ({
        id: p.id,
        topic: p.topic?.name,
        domain: p.topic?.domain?.name,
        status: p.status,
        score: p.score,
        time_spent: p.time_spent,
        last_accessed: p.last_accessed,
      })),
      skill_scores: skillScores.map((s) => ({
        domain: s.domain?.name,
        score: s.score,
      })),
      recent_interviews: interviews.map((i) => ({
        id: i.id,
        domain: i.domain_id,
        experience_level: i.experience_level,
        score: i.total_score,
        date: i.started_at,
        completed: !!i.completed_at,
      })),
    });
  } catch (err: any) {
    return internalError(`Failed to fetch progress: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { userId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const targetUserId = params.userId;

  // Users can only update their own progress
  if (userId !== targetUserId) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { topic_id, content_id, status, score, time_spent } = body || {};

  if (!topic_id || !status) {
    return error('VALIDATION_ERROR', 'topic_id and status are required', 400);
  }
  if (!['started', 'completed', 'skipped'].includes(status)) {
    return error('VALIDATION_ERROR', 'status must be started, completed or skipped', 400);
  }

  try {
    const topic = await db.topic.findUnique({ where: { id: topic_id } });
    if (!topic) return error('NOT_FOUND', 'Topic not found', 404);

    const existing = await db.userProgress.findFirst({
      where: { user_id: userId, topic_id },
    });

    const progress = existing
      ? await db.userProgress.update({
          where: { id: existing.id },
          data: {
            status,
            score: score ?? existing.score,
            time_spent: time_spent ?? existing.time_spent,
            content_id: content_id ?? existing.content_id,
            last_accessed: new Date(),
          },
        })
      : await db.userProgress.create({
          data: {
            user_id: userId,
            topic_id,
            content_id: content_id ?? null,
            status,
            score: score ?? null,
            time_spent: time_spent ?? null,
            last_accessed: new Date(),
          },
        });

    if (typeof score === 'number' && topic.domain_id) {
      const existingSkill = await db.skillScore.findFirst({
        where: { user_id: userId, domain_id: topic.domain_id },
      });
      if (existingSkill) {
        await db.skillScore.update({
          where: { id: existingSkill.id },
          data: { score },
        });
      } else {
        await db.skillScore.create({
          data: { user_id: userId, domain_id: topic.domain_id, score },
        });
      }
    }

    return ok({ message: 'Progress updated successfully', progress });
  } catch (err: any) {
    return internalError(`Failed to update progress: ${err.message}`);
  }
}
