import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { generateInterviewQuestions } from '@/lib/interview-questions';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  try {
    const interviews = await db.interview.findMany({
      where: { user_id: userId },
      orderBy: { started_at: 'desc' },
      take: 20,
      include: {
        domain: true,
        _count: { select: { questions: true } },
      },
    });
    return ok(interviews);
  } catch (err: any) {
    return internalError(`Failed to fetch interviews: ${err.message}`);
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const domainSlug = typeof body.domain === 'string' ? body.domain : '';
  const rawLevel = typeof body.experience_level === 'string' ? body.experience_level.toLowerCase() : 'beginner';
  const levelMap: Record<string, string> = {
    beginner: 'beginner',
    intermediate: 'intermediate',
    senior: 'senior',
    'lead engineer': 'lead',
    lead: 'lead',
    architect: 'architect',
  };
  const experienceLevel = levelMap[rawLevel] || 'beginner';

  const allowedTypes = ['mcq', 'descriptive', 'voice', 'debugging', 'scenario', 'architecture', 'mixed', 'coding'];
  const interviewType = allowedTypes.includes(body.interview_type) ? body.interview_type : 'mixed';
  const company = typeof body.company === 'string' && body.company.trim() ? body.company.trim() : null;
  const questionCount = Math.max(1, Math.min(parseInt(body.question_count, 10) || 5, 30));

  try {
    let domainId: string | null = null;
    if (domainSlug) {
      const domain = await db.domain.findUnique({ where: { slug: domainSlug } });
      domainId = domain?.id ?? null;
    }

    const templates = generateInterviewQuestions(domainSlug, questionCount, interviewType);

    const interview = await db.interview.create({
      data: {
        user_id: userId,
        domain_id: domainId,
        experience_level: experienceLevel,
        company,
        interview_type: interviewType,
        status: 'in_progress',
        questions: {
          create: templates.map((q, i) => ({
            question_text: q.question,
            question_type: q.type,
            difficulty: q.difficulty,
            options: q.options ?? undefined,
            correct_answer: q.correct_answer ?? null,
            order_index: i,
          })),
        },
      },
      include: {
        domain: true,
        questions: { orderBy: { order_index: 'asc' } },
      },
    });

    return ok({ ...interview, interview_questions: interview.questions });
  } catch (err: any) {
    return internalError(`Failed to create interview: ${err.message}`);
  }
}
