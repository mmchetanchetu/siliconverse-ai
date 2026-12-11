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
    const roadmap = await db.roadmaps.findUnique({
      where: { id: params.id },
      include: {
        nodes: {
          orderBy: { order_index: 'asc' },
          include: {
            topic: true,
          },
        },
        domain: true,
      },
    });

    if (!roadmap) return error('NOT_FOUND', 'Roadmap not found', 404);
    if (roadmap.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    return ok(roadmap);
  } catch (err: any) {
    return internalError(`Failed to fetch roadmap: ${err.message}`);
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

  const { title, domain_id, experience_level, career_goal, status, ai_generated } = body;

  try {
    const roadmap = await db.roadmaps.findUnique({
      where: { id: params.id },
    });

    if (!roadmap) return error('NOT_FOUND', 'Roadmap not found', 404);
    if (roadmap.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    const updated = await db.roadmaps.update({
      where: { id: params.id },
      data: {
        title: title || roadmap.title,
        domain_id: domain_id !== undefined ? domain_id : roadmap.domain_id,
        experience_level: experience_level || roadmap.experience_level,
        career_goal: career_goal !== undefined ? career_goal : roadmap.career_goal,
        status: status || roadmap.status,
        ai_generated: ai_generated !== undefined ? ai_generated : roadmap.ai_generated,
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update roadmap: ${err.message}`);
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
    const roadmap = await db.roadmaps.findUnique({
      where: { id: params.id },
    });

    if (!roadmap) return error('NOT_FOUND', 'Roadmap not found', 404);
    if (roadmap.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    await db.roadmaps.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Roadmap deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete roadmap: ${err.message}`);
  }
}
