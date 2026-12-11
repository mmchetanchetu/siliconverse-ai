import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, notFound, internalError } from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const interview = await db.interview.findFirst({
    where: { id: params.id, userId },
    include: { questions: true },
  });
  if (!interview) return notFound('Interview not found');

  const questions = interview.questions || [];
  const scored = questions.filter((q: any) => q.score !== null);
  const overall = scored.length > 0
    ? Math.round(scored.reduce((sum: number, q: any) => sum + (q.score || 0), 0) / scored.length)
    : 0;

  await db.interview.update({
    where: { id: params.id },
    data: { totalScore: overall, status: 'completed', completedAt: new Date() },
  });

  return ok({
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
