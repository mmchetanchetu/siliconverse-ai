import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  created,
  unauthorized,
  paginated,
  internalError,
} from '@/lib/api-response';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/lib/constants';

/**
 * Sanitize user input to prevent XSS
 * Strips HTML tags and escapes dangerous characters
 */
function sanitizeInput(input: string): string {
  return input
    .replace(/<[^>]*>/g, '') // Strip HTML tags
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const post_type = searchParams.get('post_type');
  const cursor = searchParams.get('cursor');
  const take = Math.min(
    parseInt(searchParams.get('take') || String(DEFAULT_PAGE_SIZE), 10),
    MAX_PAGE_SIZE
  );

  try {
    const posts = await db.communityPost.findMany({
      where: post_type ? { postType: post_type } : {},
      include: { user: true, domain: true },
      orderBy: { createdAt: 'desc' },
      take: take + 1, // Fetch one extra to detect next page
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasNextPage = posts.length > take;
    const items = hasNextPage ? posts.slice(0, -1) : posts;
    const nextCursor = items.length > 0 ? items[items.length - 1].id : null;

    return paginated(items, items.length, nextCursor, hasNextPage);
  } catch (err) {
    return internalError(`Failed to fetch posts: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { title, body: bodyText, post_type = 'question', domain_id } = body;
  if (!title) return error('VALIDATION_ERROR', 'Title required', 400);

  // Sanitize inputs to prevent XSS
  const sanitizedTitle = sanitizeInput(title.trim());
  const sanitizedBody = bodyText ? sanitizeInput(bodyText.trim()) : null;

  if (!sanitizedTitle) {
    return error('VALIDATION_ERROR', 'Title cannot be empty', 400);
  }

  try {
    const post = await db.communityPost.create({
      data: {
        userId,
        title: sanitizedTitle,
        body: sanitizedBody,
        postType: post_type,
        domainId: domain_id || null,
      },
      include: { user: true, domain: true },
    });

    return created(post);
  } catch (err) {
    return internalError(`Failed to create post: ${err instanceof Error ? err.message : String(err)}`);
  }
}
