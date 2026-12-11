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

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const interview = await db.interview.findUnique({
    where: { id: params.id },
    include: { interview_questions: true },
  });
  if (!interview) return error('NOT_FOUND', 'Interview not found', 404);

  const questions = interview.interview_questions || [];
  const scored = questions.filter((q: any) => q.score !== null);
  const overall = scored.length > 0
    ? Math.round(scored.reduce((sum: number, q: any) => sum + (q.score || 0), 0) / scored.length)
    : 0;

  return ok({
    interview_id: interview.id,
    overall_score: overall,
    technical_accuracy: interview.technical_accuracy || 0,
    completeness: interview.completeness || 0,
    confidence: interview.confidence || 0,
    communication: interview.communication || 0,
    question_count: questions.length,
    answered_count: scored.length,
    questions,
  });
}
