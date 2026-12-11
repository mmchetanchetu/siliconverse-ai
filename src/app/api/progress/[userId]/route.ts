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
        take: 20,
      }),
      db.skill_scores.findMany({
        where: { user_id: requestedUserId },
        include: { domain: true },
        orderBy: { score: 'desc' },
      }),
      db.interview.findMany({
        where: { user_id: requestedUserId },
        select: {
          id: true,
          domain: true,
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
        domain: i.domain,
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

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { topic_id, content_id, status, score, time_spent } = body;

  if (!topic_id || !status) {
    return error('VALIDATION_ERROR', 'topic_id and status are required', 400);
  }

  try {
    // Upsert progress record
    const progress = await db.user_progress.upsert({
      where: {
        user_id_topic_id: {
          user_id: userId,
          topic_id: topic_id,
        },
      },
      update: {
        status,
        score,
        time_spent,
        last_accessed: new Date(),
      },
      create: {
        user_id: userId,
        topic_id,
        content_id,
        status,
        score,
        time_spent,
        last_accessed: new Date(),
      },
    });

    // Also update skill score if provided
    if (score !== undefined) {
      await db.skill_scores.upsert({
        where: {
          user_id_domain_id: {
            user_id: userId,
            domain_id: (await db.topics.findUnique({
              where: { id: topic_id },
              select: { domain_id: true },
            }))?.domain_id,
          },
        },
        update: {
          score: score,
          updated_at: new Date(),
        },
        create: {
          user_id: userId,
          domain_id: (await db.topics.findUnique({
            where: { id: topic_id },
            select: { domain_id: true },
          }))?.domain_id,
          score,
        },
      });
    }

    return ok({ message: 'Progress updated successfully', progress });
  } catch (err: any) {
    return internalError(`Failed to update progress: ${err.message}`);
  }
}
