import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  try {
    const interviews = await db.interview.findMany({
      where: { user_id: userId },
      orderBy: { started_at: 'desc' },
      take: 20,
      include: { domain: true, _count: { select: { questions: true } } },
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

  const {
    domain,
    experience_level = 'beginner',
    company = null,
    interview_type = 'mixed',
    question_count = 5,
  } = body;

  if (!domain) {
    return error('VALIDATION_ERROR', 'domain is required', 400);
  }

  try {
    const domainName = String(domain)
      .split('-')
      .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    const domainRow = await db.domain.upsert({
      where: { slug: domain },
      create: { slug: domain, name: domainName },
      update: {},
    });

    const questions = generateQuestions(domain, Number(question_count) || 5);

    const interview = await db.interview.create({
      data: {
        user_id: userId,
        domain_id: domainRow.id,
        experience_level: String(experience_level).toLowerCase(),
        company,
        interview_type,
        status: 'in_progress',
      },
    });

    await db.interviewQuestion.createMany({
      data: questions.map((q, i) => ({
        interview_id: interview.id,
        question_text: q.question,
        question_type: q.type,
        difficulty: q.difficulty || 'intermediate',
        correct_answer: q.correct_answer || '',
        options: q.options || undefined,
        order_index: i,
      })),
    });

    const created = await db.interviewQuestion.findMany({
      where: { interview_id: interview.id },
      orderBy: { order_index: 'asc' },
    });

    return ok({ ...interview, questions: created, interview_questions: created });
  } catch (err: any) {
    return internalError(`Failed to create interview: ${err.message}`);
  }
}

function generateQuestions(domain: string, count: number) {
  const questionTemplates: Record<string, any[]> = {
    'design-verification': [
      {
        question: 'What is a UVM sequencer?',
        type: 'mcq',
        options: ['A driver', 'A sequencer that controls stimulus', 'A monitor', 'A scoreboard'],
        correct_answer: 'A sequencer that controls stimulus',
        difficulty: 'beginner',
      },
      {
        question: 'What is the purpose of assertions in DV?',
        type: 'descriptive',
        correct_answer: 'Assertions verify design behavior against specifications at runtime.',
        difficulty: 'intermediate',
      },
      {
        question: 'What is the difference between get_next_item() and get() in a UVM driver?',
        type: 'descriptive',
        correct_answer:
          'get_next_item() returns the next item without completing it; get() retrieves and removes it. Drivers use get_next_item() then item_done().',
        difficulty: 'intermediate',
      },
      {
        question: 'What is functional coverage?',
        type: 'descriptive',
        correct_answer:
          'Functional coverage measures whether the testbench exercised the intended scenarios and feature combinations.',
        difficulty: 'beginner',
      },
      {
        question: 'What is a UVM factory override?',
        type: 'descriptive',
        correct_answer:
          'A factory override substitutes one registered class type for another without changing the testbench source code.',
        difficulty: 'advanced',
      },
    ],
    'rtl-design': [
      {
        question: 'What is clock domain crossing?',
        type: 'descriptive',
        correct_answer:
          'CDC is the process of safely transferring data between logic driven by different clock domains.',
        difficulty: 'intermediate',
      },
      {
        question: 'What is the difference between a Mealy and a Moore FSM?',
        type: 'mcq',
        options: [
          'Mealy output depends on state and input; Moore output depends only on state',
          'Moore output depends on input; Mealy only on state',
          'They are identical',
          'Mealy has no state',
        ],
        correct_answer:
          'Mealy output depends on state and input; Moore output depends only on state',
        difficulty: 'beginner',
      },
    ],
    sta: [
      {
        question: 'What is a setup violation?',
        type: 'descriptive',
        correct_answer:
          'Setup violation occurs when data arrives too late at the capture flop before the clock edge.',
        difficulty: 'intermediate',
      },
      {
        question: 'What is clock uncertainty?',
        type: 'descriptive',
        correct_answer:
          'Clock uncertainty models jitter and skew margin added to timing constraints.',
        difficulty: 'advanced',
      },
    ],
    'analog-layout': [
      {
        question: 'What is common centroid layout?',
        type: 'descriptive',
        correct_answer:
          'Common centroid is a layout technique that matches devices by placing them symmetrically around a shared center.',
        difficulty: 'intermediate',
      },
    ],
    'physical-design': [
      {
        question: 'What is clock tree synthesis?',
        type: 'descriptive',
        correct_answer:
          'CTS builds a balanced clock distribution network to minimize skew and meet timing.',
        difficulty: 'intermediate',
      },
    ],
    fpga: [
      {
        question: 'What is an FPGA?',
        type: 'mcq',
        options: [
          'Field Programmable Gate Array',
          'Fixed Programming Gate Array',
          'Flexible Programmable Gate',
          'Fast Processing Gate Array',
        ],
        correct_answer: 'Field Programmable Gate Array',
        difficulty: 'beginner',
      },
    ],
  };

  const pool =
    questionTemplates[domain] || questionTemplates['design-verification'];
  const result: any[] = [];
  for (let i = 0; i < Math.max(1, count); i++) {
    result.push(pool[i % pool.length]);
  }
  return result;
}
