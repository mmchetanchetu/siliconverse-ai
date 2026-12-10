import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const domain = searchParams.get('domain');
  const topic = searchParams.get('topic');
  const difficulty = searchParams.get('difficulty');
  const type = searchParams.get('type');
  const limit = parseInt(searchParams.get('limit') || '20');
  const offset = parseInt(searchParams.get('offset') || '0');

  const questions = await db.questionBank.findMany({
    where: {
      domainId: domain || undefined,
      topicId: topic || undefined,
      difficulty: difficulty || undefined,
      questionType: type || undefined,
    },
    include: { domain: true, topic: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });
  return NextResponse.json(questions);
}
