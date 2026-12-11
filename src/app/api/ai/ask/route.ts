import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { completeChat } from '@/lib/llm';
import { rateLimit } from '@/lib/rate-limit';
import {
  ok,
  error,
  unauthorized,
  rateLimited,
  aiError,
  internalError,
} from '@/lib/api-response';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  // Rate limit AI questions
  const { allowed, remaining } = await rateLimit(`ai:ask:${userId}`, 20, '60 s');
  if (!allowed) {
    return rateLimited(`Too many AI questions. Limit: 20 per hour.`);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { question, domain = 'general', experience_level = 'beginner' } = body;

  if (!question || typeof question !== 'string') {
    return error('VALIDATION_ERROR', 'question is required and must be a string', 400);
  }

  if (question.length > 2000) {
    return error('VALIDATION_ERROR', 'Question must be under 2000 characters', 400);
  }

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
    return ok({ ...parsed, domain, experience_level });
  } catch (err: any) {
    return aiError(err.message || 'AI service error');
  }
}
