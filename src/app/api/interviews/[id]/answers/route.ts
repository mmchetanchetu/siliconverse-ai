import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let payload: any;
  const contentType = req.headers.get('content-type') || '';
  try {
    if (contentType.includes('multipart/form-data')) {
      const fd = await req.formData();
      payload = {
        question_id: fd.get('question_id') ?? fd.get('questionId'),
        answer_text: fd.get('answer_text') ?? fd.get('answerText'),
        selected_options: fd.get('selected_options'),
      };
      if (typeof payload.selected_options === 'string') {
        try {
          payload.selected_options = JSON.parse(payload.selected_options);
        } catch {
          payload.selected_options = [payload.selected_options];
        }
      }
    } else {
      payload = await req.json();
    }
  } catch {
    return error('VALIDATION_ERROR', 'Invalid request body', 400);
  }

  const questionId = payload?.question_id ?? payload?.questionId;
  const answerText =
    typeof payload?.answer_text === 'string'
      ? payload.answer_text
      : typeof payload?.answerText === 'string'
      ? payload.answerText
      : '';
  const selectedOptions: string[] = Array.isArray(payload?.selected_options)
    ? payload.selected_options.map(String)
    : answerText
    ? [answerText]
    : [];

  if (!questionId) {
    return error('VALIDATION_ERROR', 'question_id is required', 400);
  }

  try {
    const question = await db.interviewQuestion.findFirst({
      where: { id: questionId, interview_id: params.id, interview: { user_id: userId } },
    });
    if (!question) return error('NOT_FOUND', 'Question not found', 404);

    let aiAnalysis: any;
    let score = 0;

    if (question.question_type === 'mcq') {
      const correct = (question.correct_answer || '').trim();
      const isCorrect = correct.length > 0 && selectedOptions.some((o) => o.trim() === correct);
      score = isCorrect ? 100 : 0;
      aiAnalysis = { correct: isCorrect, expected: correct, selected: selectedOptions };
    } else {
      aiAnalysis = await gradeAnswer(question.question_text, answerText, question.correct_answer || '');
      score = Math.max(0, Math.min(100, Math.round(Number(aiAnalysis?.score) || 0)));
    }

    const storedAnswer = question.question_type === 'mcq' ? selectedOptions[0] || '' : answerText;
    const updated = await db.interviewQuestion.update({
      where: { id: questionId },
      data: {
        user_answer: storedAnswer || null,
        ai_analysis: aiAnalysis,
        score,
      },
    });

    const allQuestions = await db.interviewQuestion.findMany({
      where: { interview_id: params.id },
    });
    const answered = allQuestions.filter(
      (q) => typeof q.user_answer === 'string' && q.user_answer.trim().length > 0
    );
    const allAnswered = allQuestions.length > 0 && answered.length === allQuestions.length;
    const avg = answered.length
      ? Math.round(answered.reduce((sum, q) => sum + (q.score ?? 0), 0) / answered.length)
      : 0;
    const completeness = allQuestions.length
      ? Math.round((answered.length / allQuestions.length) * 100)
      : 0;

    const interview = await db.interview.update({
      where: { id: params.id },
      data: {
        total_score: avg,
        technical_accuracy: avg,
        completeness,
        confidence: Math.min(100, Math.round(avg * 0.95)),
        communication: Math.min(100, Math.round(avg * 0.9)),
        ...(allAnswered
          ? { status: 'completed', completed_at: new Date() }
          : { status: 'in_progress' }),
      },
      include: {
        domain: true,
        questions: { orderBy: { order_index: 'asc' } },
      },
    });

    return ok({
      ...updated,
      score,
      ai_analysis: aiAnalysis,
      interview: { ...interview, interview_questions: interview.questions },
    });
  } catch (err: any) {
    return internalError(`Failed to submit answer: ${err.message}`);
  }
}

async function gradeAnswer(question: string, answer: string, correctAnswer: string) {
  const trimmed = (answer || '').trim();
  if (!trimmed) {
    return { score: 0, feedback: 'No answer submitted.', matched_keywords: [], missing_points: [], suggestions: [] };
  }

  if (process.env.GROQ_API_KEY) {
    try {
      const response = await completeChat(
        'Grade this interview answer. Return JSON: { score: 0-100, technical_accuracy, completeness, missing_points, suggestions, feedback }',
        `Question: ${question}\nReference: ${correctAnswer}\nUser answer: ${answer}`
      );
      const cleaned = response
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '');
      let parsed: any = null;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start >= 0 && end > start) parsed = JSON.parse(cleaned.slice(start, end + 1));
      }
      if (parsed && typeof parsed.score === 'number') return parsed;
    } catch {
      // Fall through to the deterministic local grader.
    }
  }

  const reference = (correctAnswer || '').toLowerCase();
  const keywords = Array.from(
    new Set(
      reference
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4)
    )
  );
  const answerLower = trimmed.toLowerCase();
  const matched = keywords.filter((k) => answerLower.includes(k));
  const overlap = keywords.length ? matched.length / keywords.length : 0;
  const wordCount = trimmed.split(/\s+/).length;
  const lengthFactor = Math.min(1, wordCount / 12);

  let score: number;
  if (keywords.length === 0) {
    score = Math.round(40 + lengthFactor * 40);
  } else {
    score = Math.round(Math.min(100, overlap * 70 + lengthFactor * 30));
  }
  if (trimmed.length < 15) score = Math.min(score, 25);

  return {
    score,
    technical_accuracy: score,
    completeness: Math.round(lengthFactor * 100),
    matched_keywords: matched,
    missing_points: keywords.filter((k) => !matched.includes(k)).slice(0, 5),
    suggestions:
      score >= 70
        ? ['Good answer. Add a concrete example to make it even stronger.']
        : ['Include the key terms from the reference answer and give a short example.'],
    feedback: score >= 70 ? 'Solid answer covering the main points.' : 'Partially correct — review the key concepts and try again.',
  };
}
