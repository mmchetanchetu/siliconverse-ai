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
    const parsed = parseJsonLoose(response) || {
      beginner_explanation: response,
      intermediate_explanation: response,
      industry_explanation: response,
      key_concepts: [],
    };
    return ok({ ...parsed, domain, experience_level });
  } catch (err: any) {
    // Degrade gracefully instead of returning a 500: give the learner a useful
    // study framework even when the upstream AI provider is unavailable.
    console.error('AI ask failed:', err?.message || err);
    const topic = String(question).trim().slice(0, 140);
    const fallback = `The live AI model is temporarily unavailable, but here is how to approach "${topic}":\n\n1. Define the core concept in one sentence using the terminology from your domain.\n2. Break it down into inputs, state, and outputs (or cause, mechanism, and effect).\n3. Walk through a small concrete example — for DV, describe the UVM component or SVA sequence; for STA, sketch the timing path and slack equation.\n4. Note the common interview pitfall and how you would verify it in simulation or on silicon.\n\nTry asking again in a moment for a full AI-generated explanation.`;
    return ok({
      beginner_explanation: fallback,
      intermediate_explanation: fallback,
      industry_explanation: fallback,
      key_concepts: [],
      domain,
      experience_level,
      fallback: true,
    });
  }
}

function parseJsonLoose(text: string): any | null {
  if (!text) return null;
  const trimmed = text.trim();
  const candidates = [trimmed];
  const fenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  if (fenced !== trimmed) candidates.push(fenced);
  const start = fenced.indexOf('{');
  const end = fenced.lastIndexOf('}');
  if (start >= 0 && end > start) candidates.push(fenced.slice(start, end + 1));
  for (const candidate of candidates) {
    try {
      const value = JSON.parse(candidate);
      if (value && typeof value === 'object') return value;
    } catch {
      // try next candidate
    }
  }
  return null;
}
