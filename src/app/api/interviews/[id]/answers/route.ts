import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
import { rateLimit } from '@/lib/rate-limit';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';
import { RATE_LIMIT_INTERVIEW_ANSWER } from '@/lib/constants';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const { allowed } = await rateLimit(
    `interview:answer:${userId}`,
    RATE_LIMIT_INTERVIEW_ANSWER,
    '60 s'
  );
  if (!allowed) {
    return error('RATE_LIMITED', 'Too many answer submissions. Try again later.', 429);
  }

  let questionId: string | undefined;
  let answerText = '';
  let optionsSelected: string[] = [];

  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
    }
    questionId = body.question_id || body.questionId;
    answerText = body.answer_text ?? body.answerText ?? '';
    optionsSelected = body.options_selected || body.optionsSelected || [];
  } else {
    const formData = await req.formData();
    questionId = (formData.get('questionId') || formData.get('question_id')) as string;
    answerText = (formData.get('answerText') || formData.get('answer_text') || '') as string;
    const rawOptions = formData.get('optionsSelected') || formData.get('options_selected');
    if (rawOptions) {
      try {
        const parsed = JSON.parse(rawOptions as string);
        optionsSelected = Array.isArray(parsed) ? parsed : [String(parsed)];
      } catch {
        optionsSelected = [String(rawOptions)];
      }
    }
  }

  if (!questionId) {
    return error('VALIDATION_ERROR', 'questionId is required', 400);
  }

  try {
    const question = await db.interviewQuestion.findFirst({
      where: {
        id: questionId,
        interview_id: params.id,
        interview: { is: { user_id: userId } },
      },
    });
    if (!question) return error('NOT_FOUND', 'Question not found', 404);

    let aiAnalysis: any = null;
    let score = 0;

    if (question.question_type === 'mcq' || question.question_type === 'multiple') {
      const correct = question.correct_answer || '';
      score = optionsSelected.includes(correct) ? 100 : 0;
      aiAnalysis = { correct: score === 100, expected: correct };
    } else {
      aiAnalysis = await gradeAnswer(
        question.question_text,
        answerText,
        question.correct_answer || ''
      );
      score = Number(aiAnalysis?.score) || 0;
    }

    const updated = await db.interviewQuestion.update({
      where: { id: questionId },
      data: {
        user_answer: answerText || (optionsSelected.length ? optionsSelected.join(', ') : null),
        ai_analysis: aiAnalysis,
        score,
      },
    });

    // Once every question has a score, finalize the interview summary.
    const allQuestions = await db.interviewQuestion.findMany({
      where: { interview_id: params.id },
    });
    const scored = allQuestions.filter((q) => q.score !== null);
    if (allQuestions.length > 0 && scored.length === allQuestions.length) {
      const average = Math.round(
        scored.reduce((sum, q) => sum + (q.score || 0), 0) / scored.length
      );
      await db.interview.update({
        where: { id: params.id },
        data: {
          status: 'completed',
          total_score: average,
          technical_accuracy: average,
          completeness: 100,
          confidence: average,
          communication: average,
          completed_at: new Date(),
        },
      });
    }

    return ok({ score, ai_analysis: aiAnalysis, question: updated });
  } catch (err: any) {
    return internalError(`Failed to submit answer: ${err.message}`);
  }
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
