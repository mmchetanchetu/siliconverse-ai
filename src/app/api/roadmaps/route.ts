import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  created,
  unauthorized,
  internalError,
} from '@/lib/api-response';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const roadmaps = await db.roadmap.findMany({
    where: { userId },
    include: { nodes: { include: { topic: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return ok(roadmaps);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain, experience_level, career_goal, topics = [] } = body;

  if (!experience_level || !['beginner', 'intermediate', 'senior', 'lead', 'architect'].includes(experience_level)) {
    return error('VALIDATION_ERROR', 'Invalid experience level', 400);
  }

  try {
    const roadmap = await db.roadmap.create({
      data: {
        userId,
        domainId: domain || null,
        experienceLevel: experience_level,
        careerGoal: career_goal || null,
        aiGenerated: true,
        nodes: {
          create: topics.map((t: string, i: number) => ({
            topicId: t,
            orderIndex: i,
            status: i === 0 ? 'in_progress' : 'pending',
          })),
        },
      },
      include: { nodes: { include: { topic: true } } },
    });

    return created(roadmap);
  } catch (err) {
    return internalError(`Failed to create roadmap: ${err instanceof Error ? err.message : String(err)}`);
  }
}
