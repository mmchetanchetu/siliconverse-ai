import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
import { rateLimit } from '@/lib/rate-limit';

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  const interviews = await db.interview.findMany({
    where: { userId },
    include: { questions: true },
    orderBy: { startedAt: 'desc' },
    take: limit,
    skip: offset,
  });
  return NextResponse.json(interviews);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  // Rate limit interview creation (10 per hour per user)
  const { allowed, remaining } = await rateLimit(`interview:create:${userId}`, 10, '60 s');
  if (!allowed) {
    return NextResponse.json({ error: 'Too many interview creations. Try again later.' }, { status: 429 });
  }

  const { domain, experience_level, company, interview_type = 'mixed', topics = [], question_count = 10 } = await req.json();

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

  // Generate questions via Groq (free LLM)
  try {
    const systemPrompt = `Generate ${question_count} interview questions for VLSI domain: ${domain}, level: ${experience_level}, company: ${company || 'custom'}. Topics: ${topics.join(', ')}. Return JSON array with fields: question, type (mcq/descriptive/debugging/scenario/architecture/coding), difficulty, options (for MCQ), correctAnswer.`;

    const response = await completeChat(systemPrompt, 'Generate the questions now.');
    let questions: any[] = [];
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
    // Questions optional — interview still created
  }

  return NextResponse.json(interview, { status: 201 });
}
