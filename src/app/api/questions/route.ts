import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  ok,
  error,
  internalError,
  paginated,
} from '@/lib/api-response';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/lib/constants';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const domain = searchParams.get('domain');
  const topic = searchParams.get('topic');
  const difficulty = searchParams.get('difficulty');
  const type = searchParams.get('type');
  const cursor = searchParams.get('cursor');
  const take = Math.min(
    parseInt(searchParams.get('take') || String(DEFAULT_PAGE_SIZE), 10),
    MAX_PAGE_SIZE
  );

  try {
    const questions = await db.questionBank.findMany({
      where: {
        domainId: domain || undefined,
        topicId: topic || undefined,
        difficulty: difficulty || undefined,
        questionType: type || undefined,
      },
      include: { domain: true, topic: true },
      orderBy: { createdAt: 'desc' },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasNextPage = questions.length > take;
    const items = hasNextPage ? questions.slice(0, -1) : questions;
    const nextCursor = items.length > 0 ? items[items.length - 1].id : null;

    return paginated(items, items.length, nextCursor, hasNextPage);
  } catch (err) {
    return internalError(`Failed to fetch questions: ${err instanceof Error ? err.message : String(err)}`);
  }
}
