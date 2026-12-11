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

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'pending';
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [content, total] = await Promise.all([
      db.learning_content.findMany({
        where: {
          ai_generated: true,
          review_status: status || undefined,
        },
        include: {
          topic: {
            include: { domain: true },
          },
          user: {
            select: { id: true, full_name: true },
          },
        },
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.learning_content.count({
        where: {
          ai_generated: true,
          review_status: status || undefined,
        },
      }),
    ]);

    return ok({
      content,
      meta: {
        count: content.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch content: ${err.message}`);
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

  const { status } = body;

  if (!status || !['approved', 'rejected', 'pending'].includes(status)) {
    return error('VALIDATION_ERROR', 'Invalid status. Must be pending, approved, or rejected', 400);
  }

  try {
    const content = await db.learning_content.findUnique({
      where: { id: params.id },
    });

    if (!content) return error('NOT_FOUND', 'Content not found', 404);

    const updated = await db.learning_content.update({
      where: { id: params.id },
      data: {
        review_status: status,
        reviewed_by: userId,
        reviewed_at: new Date(),
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update content review: ${err.message}`);
  }
}
