import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
import { rateLimit } from '@/lib/rate-limit';
import {
  ok,
  error,
  created,
  paginated,
  unauthorized,
  rateLimited,
  aiError,
  internalError,
} from '@/lib/api-response';
import { RATE_LIMIT_INTERVIEW_CREATE, MAX_QUESTIONS_PER_INTERVIEW, MIN_QUESTIONS_PER_INTERVIEW } from '@/lib/constants';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  const [interviews, total] = await Promise.all([
    db.interview.findMany({
      where: { userId },
      include: { questions: true },
      orderBy: { startedAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    db.interview.count({ where: { userId } }),
  ]);

  return NextResponse.json({
    success: true,
    data: interviews,
    meta: {
      count: interviews.length,
      total,
      offset,
      limit,
      hasNextPage: offset + limit < total,
    },
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  // Rate limit interview creation
  const { allowed, remaining } = await rateLimit(`interview:create:${userId}`, RATE_LIMIT_INTERVIEW_CREATE, '60 s');
  if (!allowed) {
    return rateLimited(`Too many interview creations. Limit: ${RATE_LIMIT_INTERVIEW_CREATE} per hour.`);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain, experience_level, company, interview_type = 'mixed', topics = [], question_count = 10 } = body;

  // Validate experience level
  if (!experience_level || !['beginner', 'intermediate', 'senior', 'lead', 'architect'].includes(experience_level)) {
    return error('VALIDATION_ERROR', 'Invalid experience level', 400);
  }

  // Validate question count
  const questionCount = parseInt(question_count, 10);
  if (isNaN(questionCount) || questionCount < MIN_QUESTIONS_PER_INTERVIEW || questionCount > MAX_QUESTIONS_PER_INTERVIEW) {
    return error(
      'VALIDATION_ERROR',
      `Question count must be between ${MIN_QUESTIONS_PER_INTERVIEW} and ${MAX_QUESTIONS_PER_INTERVIEW}`,
      400
    );
  }

  // Validate topics
  if (!Array.isArray(topics) || topics.length === 0) {
    return error('VALIDATION_ERROR', 'At least one topic is required', 400);
  }

  try {
    const interview = await db.interview.create({
      data: {
        userId,
        domainId: domain || null,
        experienceLevel: experience_level,
        company: company || null,
        interviewType: interview_type,
        status: 'in_progress',
      },
    });

    // Generate questions via Groq with retry
    let questions: any[] = [];
    try {
      const systemPrompt = `Generate ${questionCount} interview questions for VLSI domain: ${domain}, level: ${experience_level}, company: ${company || 'custom'}. Topics: ${topics.join(', ')}. Return JSON array with fields: question, type (mcq/descriptive/debugging/scenario/architecture/coding), difficulty, options (for MCQ), correctAnswer.`;

      const response = await completeChat(systemPrompt, 'Generate the questions now.');
      try {
        questions = JSON.parse(response);
      } catch {
        questions = [];
      }

      const questionInserts = questions.map((q: any, i: number) => ({
        interviewId: interview.id,
        questionText: q.question,
        questionType: q.type,
        difficulty: q.difficulty,
        options: q.options || null,
        correctAnswer: q.correctAnswer || null,
        orderIndex: i,
      }));

      await db.interviewQuestion.createMany({ data: questionInserts });
    } catch (e) {
      // Questions optional — interview still created even if AI generation fails
      console.error('Question generation failed:', e);
    }

    return created(interview);
  } catch (err) {
    return internalError(`Failed to create interview: ${err instanceof Error ? err.message : String(err)}`);
  }
}
