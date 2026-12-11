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

export async function GET(
  req: NextRequest,
  { params }: { params: { domainId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const domainId = params.domainId;

  try {
    const skillScore = await db.skill_scores.findUnique({
      where: {
        user_id_domain_id: {
          user_id: userId,
          domain_id: domainId,
        },
      },
    });

    return ok({
      domain_id: domainId,
      score: skillAssessment?.score ?? 0,
      updated_at: skillAssessment?.updated_at,
    });
  } catch (err: any) {
    return internalError(`Failed to fetch skill score: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { domainId: string } }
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

  if (score === undefined || score === null) {
    return error('VALIDATION_ERROR', 'score is required', 400);
  }

  try {
    const existing = await db.skill_scores.findUnique({
      where: {
        user_id_domain_id: {
          user_id: userId,
          domain_id: params.domainId,
        },
      },
    });

    const updated = existing
      ? await db.skill_scores.update({
          where: { id: existing.id },
          data: { score },
        })
      : await db.skill_scores.create({
          data: {
            user_id: userId,
            domain_id,
            score,
          },
        });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update skill score: ${err.message}`);
  }
}
