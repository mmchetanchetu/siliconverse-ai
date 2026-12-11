import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
  created,
} from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const skillAssessments = await db.skill_scores.findMany({
      where: { user_id: userId },
      include: {
        domain: true,
      },
      orderBy: { score: 'desc' },
    });

    return ok(skillAssessments);
  } catch (err: any) {
    return internalError(`Failed to fetch skill assessments: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain_id, score, topic_id } = body;

  if (!domain_id || !score) {
    return error('VALIDATION_ERROR', 'domain_id and score are required', 400);
  }

  try {
    // Verify domain exists
    const domain = await db.domain.findUnique({ where: { id: domain_id } });
    if (!domain) return error('NOT_FOUND', 'Domain not found', 404);

    // Check if skill assessment already exists
    const existing = await db.skill_scores.findUnique({
      where: {
        user_id_domain_id: {
          user_id: userId,
          domain_id: domain_id,
        },
      },
    });

    if (existing) {
      // Update existing score
      const updated = await db.skill_scores.update({
        where: { id: existing.id },
        data: {
          score,
          updated_at: new Date(),
        },
      });
      return ok(updated);
    }

    // Create new skill score
    const skillScore = await db.skill_scores.create({
      data: {
        user_id: userId,
        domain_id,
        topic_id,
        score,
      },
    });

    return created(skillScore);
  } catch (err: any) {
    return internalError(`Failed to create skill assessment: ${err.message}`);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { score } = body;

  try {
    const skillAssessment = await db.skill_scores.findUnique({
      where: { id: params.id },
    });

    if (!skillAssessment) return error('NOT_FOUND', 'Skill assessment not found', 404);
    if (skillAssessment.user_id !== userId) return error('FORBIDDEN', 'Not authorized to update this skill assessment', 403);

    const updated = await db.skill_scores.update({
      where: { id: params.id },
      data: { score },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update skill assessment: ${err.message}`);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const skillAssessment = await db.skill_scores.findUnique({
      where: { id: params.id },
    });
    if (!skillAssessment) return error('NOT_FOUND', 'Skill assessment not found', 404);
    if (skillAssessment.user_id !== userId) return error('FORBIDDEN', 'Not authorized to delete this skill assessment', 403);

    await db.skill_scores.delete({ where: { id: params.id } });
    return ok({ message: 'Skill assessment deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete skill assessment: ${err.message}`);
  }
}
