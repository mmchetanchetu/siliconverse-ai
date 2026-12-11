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

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { searchParams } = new URL(req.url);
  const domain = searchParams.get('domain');
  const topic = searchParams.get('topic');
  const difficulty = searchParams.get('difficulty');
  const type = searchParams.get('type');
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [questions, total] = await Promise.all([
      db.questionBank.findMany({
        where: {
          domain_id: domain || undefined,
          topic_id: topic || undefined,
          difficulty: difficulty || undefined,
          question_type: type || undefined,
        },
        include: {
          domain: { select: { name: true } },
          topic: { select: { name: true } },
        },
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.questionBank.count({
        where: {
          domain_id: domain || undefined,
          topic_id: topic || undefined,
          difficulty: difficulty || undefined,
          question_type: type || undefined,
        },
      }),
    ]);

    return ok({
      questions,
      meta: {
        count: questions.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch questions: ${err.message}`);
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const {
    domain_id,
    topic_id,
    question_text,
    question_type,
    difficulty,
    experience_level,
    options,
    correct_answer,
    explanation,
    company_tag,
  } = body;

  if (!question_text || !question_type || !difficulty || !experience_level) {
    return error('VALIDATION_ERROR', 'Missing required fields', 400);
  }

  try {
    const question = await db.questionBank.create({
      data: {
        domain_id,
        topic_id,
        question_text,
        question_type,
        difficulty,
        experience_level,
        options,
        correct_answer,
        explanation,
        company_tag,
      },
    });

    return created(question);
  } catch (err: any) {
    return internalError(`Failed to create question: ${err.message}`);
  }
}
