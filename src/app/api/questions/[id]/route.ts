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
  try {
    const question = await db.questionBank.findUnique({
      where: { id: params.id },
      include: {
        domain: true,
        topic: true,
      },
    });

    if (!question) {
      return error('NOT_FOUND', 'Question not found', 404);
    }

    return ok(question);
  } catch (err: any) {
    return internalError(`Failed to fetch question: ${err.message}`);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { domain_id, topic_id, question_text, question_type, difficulty, experience_level, options, correct_answer, explanation, company_tag } = await req.json();

  try {
    const question = await db.questionBank.update({
      where: { id: params.id },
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

    return ok(question);
  } catch (err: any) {
    return internalError(`Failed to update question: ${err.message}`);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  try {
    await db.questionBank.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Question deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete question: ${err.message}`);
  }
}
