import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
  notFound,
} from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const subscriptionTier = (session as any)?.subscriptionTier;
  if (subscriptionTier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'pending';
  const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [content, total] = await Promise.all([
      db.learningContent.findMany({
        where: {
          aiGenerated: true,
          ...(status !== 'all' ? { reviewStatus: status } : {}),
        },
        include: {
          domain: true,
          topic: true,
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.learningContent.count({
        where: {
          aiGenerated: true,
          ...(status !== 'all' ? { reviewStatus: status } : {}),
        },
      }),
    ]);

    return ok({
      items: content,
      meta: {
        count: content.length,
        total,
        offset,
        limit,
        hasNextPage: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch content: ${err.message}`);
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const subscriptionTier = (session as any)?.subscriptionTier;
  if (subscriptionTier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { contentId, status, reviewNotes } = body;

  if (!contentId || !status) {
    return error('VALIDATION_ERROR', 'contentId and status are required', 400);
  }

  if (!['approved', 'rejected', 'needs_revision'].includes(status)) {
    return error('VALIDATION_ERROR', 'Invalid status. Must be: approved, rejected, or needs_revision', 400);
  }

  try {
    const content = await db.learningContent.update({
      where: { id: contentId },
      data: {
        reviewStatus: status,
        ...(reviewNotes !== undefined ? { reviewNotes } : {}),
        ...(status === 'approved' ? { publishedAt: new Date() } : {}),
      },
      include: {
        domain: true,
        topic: true,
      },
    });

    if (!content) {
      return notFound('Content not found');
    }

    return ok(content);
  } catch (err: any) {
    return internalError(`Failed to update content: ${err.message}`);
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const subscriptionTier = (session as any)?.subscriptionTier;
  if (subscriptionTier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  const { searchParams } = new URL(req.url);
  const contentId = searchParams.get('contentId');

  if (!contentId) {
    return error('VALIDATION_ERROR', 'contentId is required', 400);
  }

  try {
    const content = await db.learningContent.delete({
      where: { id: contentId },
    });

    return ok({ message: 'Content deleted successfully', id: content.id });
  } catch (err: any) {
    return internalError(`Failed to delete content: ${err.message}`);
  }
}
