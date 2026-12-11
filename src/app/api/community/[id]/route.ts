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
  const { searchParams } = new URL(req.url);
  const domain = searchParams.get('domain');
  const postType = searchParams.get('postType');
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [posts, total] = await Promise.all([
      db.communityPosts.findMany({
        where: {
          domain_id: domain || undefined,
          post_type: postType || undefined,
        },
        include: {
          user: {
            select: {
              id: true,
              full_name: true,
              avatar_url: true,
              reputation_score: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.communityPosts.count({
        where: {
          domain_id: domain || undefined,
          post_type: postType || undefined,
        },
      }),
    ]);

    return ok({
      posts,
      meta: {
        count: posts.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch community posts: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { title, body: bodyText, post_type, domain_id } = body;

  if (!title || !body_text || !post_type) {
    return error('VALIDATION_ERROR', 'title, body, and post_type are required', 400);
  }

  try {
    const post = await db.communityPosts.create({
      data: {
        title,
        body: bodyText,
        post_type,
        domain_id,
        user_id: (session as any).user.id,
      },
      include: {
        user: {
          select: {
            id: true,
            full_name: true,
            avatar_url: true,
            reputation_score: true,
          },
        },
      },
    });

    return created(post);
  } catch (err: any) {
    return internalError(`Failed to create community post: ${err.message}`);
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
    const post = await db.communityPosts.findUnique({
      where: { id: params.id },
    });

    if (!post) return error('NOT_FOUND', 'Post not found', 404);
    if (post.user_id !== userId && (session as any).subscription_tier !== 'enterprise') {
      return error('FORBIDDEN', 'Not authorized to delete this post', 403);
    }

    await db.communityPosts.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Post deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete post: ${err.message}`);
  }
}
