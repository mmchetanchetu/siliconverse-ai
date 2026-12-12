import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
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

  // Rate limit layout submissions (30 per hour per user)
  const { allowed } = await rateLimit(`layout:submit:${userId}`, 30, '60 s');
  if (!allowed) {
    return rateLimited('Too many layout submissions. Try again later.');
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { challengeId, layoutElements, timeSpent, notes } = body;

  if (!challengeId) {
    return error('VALIDATION_ERROR', 'challengeId is required', 400);
  }

  // Fetch challenge definition
  const challenge = getChallengeById(challengeId);
  if (!challenge) {
    return error('NOT_FOUND', 'Challenge not found', 404);
  }

  try {
    // Evaluate layout against challenge requirements using AI
    const evaluation = await evaluateLayoutWithAI(challenge, layoutElements || []);

    // Save submission to database
    const submission = await db.layoutSubmission.create({
      data: {
        userId,
        challengeId,
        layoutElements,
        timeSpent: timeSpent || 0,
        score: evaluation.score,
        passed: evaluation.passed,
        feedback: evaluation.feedback,
        aiAnalysis: evaluation.aiAnalysis,
        xpEarned: evaluation.passed ? challenge.xp : 0,
      },
    });

    // Award XP to user
    if (evaluation.passed) {
      await updateUserXP(userId, evaluation.xpEarned);
    }

    return ok({
      challengeId,
      submissionId: submission.id,
      passed: evaluation.passed,
      score: evaluation.score,
      xpEarned: evaluation.passed ? challenge.xp : 0,
      feedback: evaluation.feedback,
      aiAnalysis: evaluation.aiAnalysis,
      violations: evaluation.violations,
    });
  } catch (err: any) {
    return internalError(`Submission failed: ${err.message}`);
  }
}

function getChallengeById(id: string) {
  const challenges = [
    {
      id: 'inv-layout',
      title: 'Inverter Layout',
      description: 'Draw a CMOS inverter with 1 NMOS + 1 PMOS connected properly',
      domain: 'analog-layout',
      difficulty: 'beginner',
      xp: 50,
      requirements: [
        { type: 'nmos', count: 1 },
        { type: 'pmos', count: 1 },
        { type: 'contact', minCount: 2 },
      ],
      drcRules: ['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP'],
    },
    {
      id: 'cc-pair',
      title: 'Common Centroid Pair',
      description: 'Create a 2×2 common centroid capacitor matching pair',
      domain: 'analog-layout',
      difficulty: 'intermediate',
      xp: 100,
      requirements: [
        { type: 'capacitor', count: 4 },
      ],
      drcRules: ['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP'],
    },
    {
      id: 'guard-ring',
      title: 'Guard Ring Design',
      description: 'Add guard rings around a sensitive analog block',
      domain: 'analog-layout',
      difficulty: 'intermediate',
      xp: 75,
      requirements: [
        { type: 'nmos', count: 2 },
        { type: 'contact', minCount: 4 },
      ],
      drcRules: ['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP'],
    },
    {
      id: 'drc-fix',
      title: 'DRC Debugging Challenge',
      description: 'Fix a layout with intentional DRC violations',
      domain: 'analog-layout',
      difficulty: 'advanced',
      xp: 150,
      requirements: [
        { type: 'nmos', count: 2 },
        { type: 'pmos', count: 2 },
      ],
      drcRules: ['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP'],
    },
  ];
  return challenges.find((c) => c.id === id);
}

async function updateUserXP(userId: string, xp: number) {
  if (!xp) return;
  await db.profile.update({
    where: { id: userId },
    data: { total_xp: { increment: xp } },
  });
}

async function evaluateLayoutWithAI(challenge: any, layoutElements: any[]) {
  const typeCounts: Record<string, number> = {};
  layoutElements.forEach((el) => {
    typeCounts[el.type] = (typeCounts[el.type] || 0) + 1;
  });

  // Build requirement check
  let passed = true;
  const requirementChecks: Array<{ requirement: string; met: boolean; detail: string }> = [];

  challenge.requirements.forEach((req: any) => {
    const count = typeCounts[req.type] || 0;
    const met = req.minCount ? count >= req.minCount : count >= req.count;
    if (!met) passed = false;
    requirementChecks.push({
      requirement: `${req.type} × ${req.count || req.minCount}`,
      met,
      detail: `Have ${count}, need ${req.count || req.minCount}`,
    });
  });

  // AI evaluation for layout quality
  let aiScore = 50;
  let aiFeedback = 'Layout submitted for review.';
  let aiAnalysis: any = {};

  try {
    const systemPrompt = `You are an expert VLSI layout engineer. Evaluate this layout submission for the challenge: "${challenge.title}" (${challenge.description}).

Layout elements submitted:
${JSON.stringify(layoutElements, null, 2)}

Requirements:
${challenge.requirements.map((r: any) => `- ${r.type}: ${r.count || r.minCount} instance(s)`).join('\n')}

Evaluate on:
1. Correctness (did they place the right components?)
2. Layout quality (proper spacing, alignment)
3. Design rule compliance
4. Best practices (matching, symmetry, guard rings where applicable)

Return JSON with:
- score: 0-100 overall layout quality
- feedback: encouraging but constructive feedback string
- strengths: array of what they did well
- improvements: array of specific improvements
- missingConcepts: array of concepts they should study
- nextSteps: array of suggested next challenges`;

    const response = await completeChat(systemPrompt, 'Evaluate this layout submission.');
    try {
      aiAnalysis = JSON.parse(response);
      aiScore = aiAnalysis.score || 50;
      aiFeedback = aiAnalysis.feedback || 'Layout submitted.';
    } catch {
      aiScore = 60;
      aiFeedback = response.substring(0, 500);
    }
  } catch (e) {
    aiScore = 50;
    aiFeedback = 'AI evaluation unavailable. Layout submitted for manual review.';
  }

  passed = passed && aiScore >= 60;
  const score = Math.round((passed ? 70 : 40) + aiScore * 0.3);

  return {
    passed,
    score: Math.min(100, score),
    xpEarned: passed ? challenge.xp : 0,
    feedback: aiFeedback,
    aiAnalysis,
    violations: requirementChecks
      .filter((rc) => !rc.met)
      .map((rc) => ({
        rule: 'REQUIREMENT',
        message: rc.detail,
        severity: 'error' as const,
      })),
  };
}
