import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  try {
    const interview = await db.interview.findFirst({
      where: { id: params.id, user_id: userId },
      include: {
        domain: true,
        questions: { orderBy: { order_index: 'asc' } },
      },
    });

    if (!interview) return error('NOT_FOUND', 'Interview not found', 404);

    return ok({
      ...interview,
      questions: interview.questions,
      interview_questions: interview.questions,
    });
  } catch (err: any) {
    return internalError(`Failed to fetch interview: ${err.message}`);
  }
}
