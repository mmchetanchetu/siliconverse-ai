import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
import { rateLimit } from '@/lib/rate-limit';
import {
  ok,
  error,
  unauthorized,
  rateLimited,
  internalError,
} from '@/lib/api-response';
import { RATE_LIMIT_INTERVIEW_ANSWER } from '@/lib/constants';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  // Rate limit answer submission
  const { allowed, remaining } = await rateLimit(`interview:answer:${userId}`, RATE_LIMIT_INTERVIEW_ANSWER, '60 s');
  if (!allowed) {
    return rateLimited(`Too many answer submissions. Limit: ${RATE_LIMIT_INTERVIEW_ANSWER} per hour.`);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { question_id, answer_text, options_selected } = body;

  if (!question_id) {
    return error('VALIDATION_ERROR', 'question_id is required', 400);
  }

  const question = await db.interviewQuestion.findFirst({
    where: { id: question_id, interviewId: params.id, interview: { userId } },
  });
  if (!question) return error('NOT_FOUND', 'Question not found', 404);

  let ai_analysis: any = null;
  let score = 0;

  if (question.questionType === 'mcq') {
    score = (options_selected || []).includes(question.correctAnswer || '') ? 100 : 0;
    ai_analysis = { correct: score === 100, expected: question.correctAnswer };
  } else {
    ai_analysis = await gradeAnswer(question.questionText, answer_text || '', question.correctAnswer || '');
    score = ai_analysis.score || 0;
  }

  const updated = await db.interviewQuestion.update({
    where: { id: question_id },
    data: {
      userAnswer: answer_text || null,
      aiAnalysis: ai_analysis,
      score,
    },
  });

  return ok(updated);
}

async function gradeAnswer(question: string, answer: string, correctAnswer: string) {
  try {
    const response = await completeChat(
      'Grade this interview answer. Return JSON: { score: 0-100, technical_accuracy, completeness, missing_points, suggestions, feedback }',
      `Question: ${question}\nReference: ${correctAnswer}\nUser answer: ${answer}`
    );
    try {
      return JSON.parse(response);
    } catch {
      return { score: 50, feedback: response };
    }
  } catch {
    return { score: 0, error: 'Grading failed' };
  }
}
