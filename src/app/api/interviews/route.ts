import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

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

  const { domain, experience_level, company, interview_type = 'mixed', question_count = 10 } =
    await req.json();

  try {
    const interview = await db.interview.create({
      data: {
        user_id: userId,
        domain_id: domain,
        experience_level,
        company,
        interview_type,
        status: 'in_progress',
      },
    });

    // Generate questions dynamically based on domain
    const domainTopics: Record<string, string[]> = {
      design-verification: ['UVM', 'Assertions', 'Coverage', 'SystemVerilog', 'Formal Verification'],
      rtl-design: ['FSM Design', 'Clock Domain Crossing', 'Pipeline Design', 'Low Power'],
      physical-design: ['Floorplanning', 'Placement', 'CTS', 'Routing', 'STA', 'Signoff'],
      analog-layout: ['Matching Techniques', 'Common Centroid', 'Guard Rings', 'LVS', 'DRC'],
      analog-design: ['Op-Amps', 'Bandgap', 'PLL', 'ADC/DAC'],
      digital-design: ['Combinational Logic', 'Sequential Logic', 'Arithmetic', 'Memory'],
      sta: ['Setup/Hold Timing', 'Clock Uncertainty', 'OCV', 'ECO'],
      dft: ['Scan', 'ATPG', 'BIST', 'Boundary Scan'],
      fpga: ['FPGA Architecture', 'Synthesis', 'Implementation', 'Timing Closure'],
      embedded: ['ARM Architecture', 'RTOS', 'Bare Metal'],
      architecture: ['Pipelining', 'Cache Coherency', 'Branch Prediction', 'Memory Hierarchy'],
      soc: ['Interconnect', 'Power Management', 'Verification Flow'],
      lowpower: ['UPF', 'CPF', 'Power Aware Verification'],
      emulation: ['Emulators', 'FPGA Prototyping', 'Hybrid Verification'],
      linux: ['Bash', 'Tcl', 'Perl', 'Make'],
      python: ['Regression', 'Data Analysis', 'Flow Automation'],
      'ai-semiconductor': ['ML for EDA', 'AI-Driven Verification', 'Neural Network Accelerators'],
    };

    const domainTopicsList = domainTopics[domain] || ['General Knowledge'];
    const randomQuestionCount = Math.min(question_count, domainTopicsList.length);
    const questions = domainTopicsList.map((topic, index) => ({
      question_text: `What is ${topic}?`,
      question_type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'See explanation',
      order_index: i,
    }));

    const newQuestions = await db.interviewQuestion.createMany({
      data: questions.map((q, i) => ({
        interview_id: interview.id,
        question_text: q.question,
        question_type: q.question_type,
        difficulty: 'intermediate',
        correct_answer: q.correct_answer || null,
        options: null,
        order_index: i,
      })),
    });

    return ok(interview);
  } catch (err: any) {
    return internalError(`Failed to create interview: ${err.message}`);
  }
}
