import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { completeChat } from '@/lib/llm';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  // Rate limit AI questions (20 per hour per user to control AI costs)
  const { allowed, remaining } = await rateLimit(`ai:ask:${userId}`, 20, '60 s');
  if (!allowed) {
    return NextResponse.json({ error: 'Too many AI questions. Try again later.' }, { status: 429 });
  }

  const { question, domain = 'general', experience_level = 'beginner' } = await req.json();
  if (!question) return NextResponse.json({ error: 'Question required' }, { status: 400 });

  const systemPrompt = `You are an expert VLSI tutor. Answer the user's question at three levels: beginner, intermediate, industry. Domain: ${domain}. Experience: ${experience_level}. Provide ORIGINAL explanations only — never copy verbatim from sources. Return JSON with keys: beginner_explanation, intermediate_explanation, industry_explanation, real_world_use_cases, example_code, diagram_svg, key_concepts, suggested_followups, learning_plan.`;

  try {
    const response = await completeChat(systemPrompt, question);
    let parsed: any;
    try {
      parsed = JSON.parse(response);
    } catch {
      parsed = {
        beginner_explanation: response,
        intermediate_explanation: response,
        industry_explanation: response,
        key_concepts: [],
      };
    }
    return NextResponse.json({ ...parsed, domain, experience_level });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
