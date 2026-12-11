import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { ok, error, unauthorized } from '@/lib/api-response';

// Layout challenges database (in-memory for now, can be moved to PostgreSQL)
const LAYOUT_CHALLENGES = [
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

export async function GET() {
  return ok(LAYOUT_CHALLENGES);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { challengeId, layoutElements, timeSpent } = body;

  if (!challengeId) {
    return error('VALIDATION_ERROR', 'challengeId is required', 400);
  }

  const challenge = LAYOUT_CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) {
    return error('NOT_FOUND', 'Challenge not found', 404);
  }

  // Evaluate layout against challenge requirements
  const evaluation = evaluateLayout(challenge, layoutElements || []);

  return ok({
    challengeId,
    passed: evaluation.passed,
    xpEarned: evaluation.passed ? challenge.xp : 0,
    feedback: evaluation.feedback,
    violations: evaluation.violations,
    timeSpent,
  });
}

function evaluateLayout(challenge: any, elements: any[]) {
  const violations = [];
  let passed = true;

  // Count elements by type
  const typeCounts: Record<string, number> = {};
  elements.forEach((el) => {
    typeCounts[el.type] = (typeCounts[el.type] || 0) + 1;
  });

  // Check requirements
  challenge.requirements.forEach((req: any) => {
    const count = typeCounts[req.type] || 0;
    if (req.minCount && count < req.minCount) {
      passed = false;
      violations.push({
        rule: 'MISSING_ELEMENT',
        message: `Missing ${req.type}: need at least ${req.minCount}, have ${count}`,
        severity: 'error',
      });
    } else if (!req.minCount && count < req.count) {
      passed = false;
      violations.push({
        rule: 'MISSING_ELEMENT',
        message: `Missing ${req.type}: need ${req.count}, have ${count}`,
        severity: 'error',
      });
    }
  });

  const feedback = passed
    ? 'Excellent! Layout meets all requirements.'
    : 'Layout needs improvements. Check the violations below.';

  return { passed, feedback, violations };
}
