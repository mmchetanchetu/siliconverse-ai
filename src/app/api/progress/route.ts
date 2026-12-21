import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
} from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'dashboard';

  try {
    if (type === 'dashboard') {
      const [progress, interviews, skills] = await Promise.all([
        db.userProgress.findMany({ where: { user_id: userId } }),
        db.interview.findMany({ where: { user_id: userId } }),
        db.skillScore.findMany({ where: { user_id: userId }, include: { domain: true } }),
      ]);

      return ok({
        content_completed: progress.filter(p => p.status === 'completed').length,
        total_content: progress.length,
        total_interviews: interviews.length,
        avg_score: interviews.length
          ? Math.round(interviews.reduce((sum: number, i: any) => sum + (i.total_score || 0), 0) / interviews.length)
          : 0,
        skill_scores: skills.map(s => ({ domain: s.domain?.name || 'Unknown', score: s.score })),
      });
    }

    if (type === 'skill-scores') {
      const skills = await db.skillScore.findMany({
        where: { user_id: userId },
        include: { domain: true },
      });
      return ok(skills.map(s => ({ domain: s.domain?.name || 'Unknown', score: s.score })));
    }

    if (type === 'streak') {
      const data = await db.userProgress.findMany({
        where: { user_id: userId },
        select: { last_accessed: true },
        orderBy: { last_accessed: 'desc' },
      });

      let streak = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      for (const row of data) {
        const d = new Date(row.last_accessed);
        d.setHours(0, 0, 0, 0);
        if (d.getTime() === today.getTime() || d.getTime() === today.getTime() - 86400000 * streak) {
          streak++;
          today.setDate(today.getDate() - 1);
        } else {
          break;
        }
      }

      return ok({ streak });
    }

    return error('VALIDATION_ERROR', 'Invalid type', 400);
  } catch (err) {
    return internalError(`Failed to fetch progress: ${err instanceof Error ? err.message : String(err)}`);
  }
}
