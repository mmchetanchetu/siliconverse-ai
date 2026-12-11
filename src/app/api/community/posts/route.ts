import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const post_type = searchParams.get('post_type');

  const posts = await db.communityPost.findMany({
    where: post_type ? { postType: post_type } : {},
    include: { user: true, domain: true },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(posts);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const { title, body, post_type = 'question', domain_id } = await req.json();
  if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 });

  const post = await db.communityPost.create({
    data: {
      userId,
      title,
      body: body || null,
      postType: post_type,
      domainId: domain_id || null,
    },
    include: { user: true, domain: true },
  });

  return NextResponse.json(post, { status: 201 });
}
