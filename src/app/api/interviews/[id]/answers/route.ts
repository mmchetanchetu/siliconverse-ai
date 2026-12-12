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
  internalError,
} from '@/lib/api-response';
import { RATE_LIMIT_INTERVIEW_ANSWER } from '@/lib/constants';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const formData = await req.formData();
  const questionId = formData.get('questionId') as string;
  const answerText = formData.get('answerText') as string;

  if (!questionId) {
    return error('VALIDATION_ERROR', 'questionId is required', 400);
  }

  const question = await db.interview_questions.findFirst({
    where: { id: questionId, interviewId: params.id, interview: { userId } },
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

  const updated = await db.interview_questions.update({
    where: { id: questionId },
    data: {
      user_answer: answer_text || null,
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
