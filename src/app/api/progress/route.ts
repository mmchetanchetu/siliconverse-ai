import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'dashboard';

  if (type === 'dashboard') {
    const [progress, interviews, skills] = await Promise.all([
      db.userProgress.findMany({ where: { userId } }),
      db.interview.findMany({ where: { userId } }),
      db.skillScore.findMany({ where: { userId }, include: { domain: true } }),
    ]);

    return NextResponse.json({
      content_completed: progress.filter(p => p.status === 'completed').length,
      total_content: progress.length,
      total_interviews: interviews.length,
      avg_score: interviews.length
        ? Math.round(interviews.reduce((sum, i) => sum + (i.totalScore || 0), 0) / interviews.length)
        : 0,
      skill_scores: skills.map(s => ({ domain: s.domain?.name || 'Unknown', score: s.score })),
    });
  }

  if (type === 'skill-scores') {
    const skills = await db.skillScore.findMany({
      where: { userId },
      include: { domain: true },
    });
    return NextResponse.json(skills.map(s => ({ domain: s.domain?.name || 'Unknown', score: s.score })));
  }

  return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
}
