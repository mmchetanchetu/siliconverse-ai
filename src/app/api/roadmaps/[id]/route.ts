import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  notFound,
  internalError,
} from '@/lib/api-response';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { status } = await req.json();

  if (!status || !['pending', 'in_progress', 'completed', 'skipped'].includes(status)) {
    return error('VALIDATION_ERROR', 'Invalid status', 400);
  }

  try {
    const node = await db.roadmapNode.update({
      where: { id: params.id },
      data: {
        status,
        completedAt: status === 'completed' ? new Date() : null,
      },
    });

    return ok(node);
  } catch (err) {
    return internalError(`Failed to update roadmap node: ${err instanceof Error ? err.message : String(err)}`);
  }
}
