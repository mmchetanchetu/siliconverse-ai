import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');

  if (slug) {
    const domain = await db.domain.findUnique({
      where: { slug },
      include: { topics: true },
    });
    if (!domain) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(domain);
  }

  const domains = await db.domain.findMany({ orderBy: { name: 'asc' } });
  return NextResponse.json(domains);
}
