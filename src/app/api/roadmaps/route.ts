import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const roadmaps = await db.roadmap.findMany({
    where: { userId },
    include: { nodes: { include: { topic: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(roadmaps);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const { domain, experience_level, career_goal, topics = [] } = await req.json();

  const roadmap = await db.roadmap.create({
    data: {
      userId,
      title: `${domain} Roadmap — ${experience_level}`,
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

  return NextResponse.json(roadmap, { status: 201 });
}
