import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

async function isAdmin(session: any) {
  if (!session?.user?.id) return false;
  const profile = await db.profile.findUnique({ where: { id: session.user.id } });
  return profile?.subscriptionTier === 'enterprise';
}

export async function GET(
  req: Request,
  { params }: { params: { module: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(await isAdmin(session))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const module = params.module;

  if (module === 'users') {
    const users = await db.profile.findMany({
      include: { interviews: true, skillScores: true, certifications: true },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(users);
  }

  if (module === 'metrics') {
    const [users, interviews, content] = await Promise.all([
      db.profile.findMany(),
      db.interview.findMany(),
      db.learningContent.findMany(),
    ]);
    return NextResponse.json({
      total_users: users.length,
      total_interviews: interviews.length,
      avg_interview_score: interviews.length
        ? Math.round(interviews.reduce((sum: number, i: any) => sum + (i.totalScore || 0), 0) / interviews.length)
        : 0,
      total_content: content.length,
    });
  }

  if (module === 'search-trends') {
    const searches = await db.searchQuery.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return NextResponse.json(searches);
  }

  if (module === 'content-gaps') {
    const gaps = await db.contentGap.findMany({
      include: { domain: true },
      orderBy: { gapScore: 'desc' },
    });
    return NextResponse.json(gaps);
  }

  if (module === 'interview-analytics') {
    const interviews = await db.interview.findMany({
      include: { domain: true },
      where: { totalScore: { not: null } },
    });
    return NextResponse.json(interviews);
  }

  if (module === 'ai-suggestions') {
    const gaps = await db.contentGap.findMany({
      where: { status: 'open' },
      include: { domain: true },
      orderBy: { gapScore: 'desc' },
    });
    return NextResponse.json(gaps);
  }

  return NextResponse.json({ error: 'Unknown module' }, { status: 400 });
}
