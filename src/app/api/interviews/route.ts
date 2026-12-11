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

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  try {
    const interviews = await db.interview.findMany({
      where: { user_id: userId },
      orderBy: { started_at: 'desc' },
      take: 20,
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
  let body;
  try { body = await req.json(); } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain, experience_level, question_count = 5 } = body;

  try {
    const questions = await generateQuestions(domain, experience_level, question_count);

    const interview = await db.interview.create({
      data: {
        user_id: userId,
        domain_id: domain,
        experience_level,
        status: 'in_progress',
      },
      include: {
        interview_questions: true,
      },
    });

    await db.interview_question.createMany({
      data: questions.map((q, i) => ({
        interview_id: interview.id,
        question_text: q.question,
        question_type: q.type,
        difficulty: 'intermediate',
        correct_answer: q.correct_answer || '',
        options: q.options || [],
        order_index: i,
      })),
    });

    return created(interview);
  } catch (err: any) {
    return internalError(`Failed to create interview: ${err.message}`);
  }
}

async function generateQuestions(domain: string, level: string, count: number) {
  const questionTemplates: Record<string, any[]> = {
    'design-verification': [
      { question: 'What is a UVM sequencer?', type: 'mcq', options: ['A driver', 'A sequencer that controls stimulus', 'A monitor', 'A scoreboard'], correct_answer: 'A sequencer that controls stimulus' },
      { question: 'What is the purpose of assertions in DV?', type: 'descriptive', correct_answer: 'Assertions verify design behavior against specifications at runtime.' },
    ],
    'rtl-design': [
      { question: 'What is clock domain crossing?', type: 'descriptive', correct_answer: 'CDC is the process of transferring data between different clock domains.' },
    ],
    'sta': [
      { question: 'What is setup violation?', type: 'descriptive', correct_answer: 'Setup violation occurs when data arrives too late at the capture flop before the clock edge.' },
    ],
    'analog-layout': [
      { question: 'What is common centroid layout?', type: 'descriptive', correct_answer: 'Common centroid is a layout technique used to match devices by symmetry.' },
    ],
    'fpga': [
      { question: 'What is an FPGA?', type: 'mcq', options: ['Field Programmable Gate Array', 'Fixed Programming Gate Array', 'Flexible Programmable Gate', 'Fast Processing Gate Array'], correct_answer: 'Field Programmable Gate Array' },
    ],
  };

  const domainQuestions = questionTemplates[domain] || questionTemplates['design-verification'];
  return questions.slice(0, Math.min(count, questionTemplates[domain].length || questionTemplates['design-verification'].length));
}
