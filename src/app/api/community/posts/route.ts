import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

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

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const post_type = searchParams.get('post_type');
  const cursor = searchParams.get('cursor');
  const take = Math.min(
    parseInt(searchParams.get('take') || String(DEFAULT_PAGE_SIZE), 10),
    MAX_PAGE_SIZE
  );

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

  return NextResponse.json({
    items,
    nextCursor,
    hasNextPage,
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const { title, body, post_type = 'question', domain_id } = await req.json();
  if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 });

  // Sanitize inputs to prevent XSS
  const sanitizedTitle = sanitizeInput(title.trim());
  const sanitizedBody = body ? sanitizeInput(body.trim()) : null;

  if (!sanitizedTitle) {
    return NextResponse.json({ error: 'Title cannot be empty' }, { status: 400 });
  }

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

  return NextResponse.json(post, { status: 201 });
}
