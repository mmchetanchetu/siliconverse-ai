import { NextRequest } from 'next/server';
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

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'pending';
  const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10) || 20, 100);
  const offset = parseInt(searchParams.get('offset') || '0', 10) || 0;

  try {
    const where = {
      ai_generated: true,
      review_status: status || undefined,
    };
    const [content, total] = await Promise.all([
      db.learningContent.findMany({
        where,
        include: {
          topic: {
            include: { domain: true },
          },
        },
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.learningContent.count({ where }),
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

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return error('VALIDATION_ERROR', 'Content id query parameter is required', 400);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { status } = body || {};
  if (!status || !['approved', 'rejected', 'pending', 'needs_revision'].includes(status)) {
    return error('VALIDATION_ERROR', 'Invalid status. Must be pending, approved, rejected, or needs_revision', 400);
  }

  try {
    const content = await db.learningContent.findUnique({ where: { id } });
    if (!content) return error('NOT_FOUND', 'Content not found', 404);

    const updated = await db.learningContent.update({
      where: { id },
      data: {
        review_status: status,
        published_at: status === 'approved' ? new Date() : null,
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update content review: ${err.message}`);
  }
}
