import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const interview = await db.interview.findFirst({
    where: { id: params.id, userId },
    include: { questions: true },
  });
  if (!interview) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const questions = interview.questions || [];
  const scored = questions.filter((q: any) => q.score !== null);
  const overall = scored.length > 0
    ? Math.round(scored.reduce((sum: number, q: any) => sum + (q.score || 0), 0) / scored.length)
    : 0;

  await db.interview.update({
    where: { id: params.id },
    data: { totalScore: overall, status: 'completed', completedAt: new Date() },
  });

  return NextResponse.json({
    interview_id: interview.id,
    overall_score: overall,
    technical_accuracy: interview.technicalAccuracy,
    completeness: interview.completeness,
    confidence: interview.confidence,
    communication: interview.communication,
    question_count: questions.length,
    answered_count: scored.length,
    questions,
  });
}
