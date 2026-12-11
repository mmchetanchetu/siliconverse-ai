import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const formData = await req.formData();
  const audio = formData.get('audio') as File;
  const questionId = formData.get('question_id') as string;

  if (!audio || !questionId) {
    return error('VALIDATION_ERROR', 'Audio and question_id required', 400);
  }

  const question = await db.interviewQuestion.findFirst({
    where: { id: questionId, interviewId: params.id, interview: { userId } },
  });
  if (!question) return error('NOT_FOUND', 'Question not found', 404);

  // For now, just return success without actual audio processing
  // to avoid importing cloud storage
  const updated = await db.interviewQuestion.update({
    where: { id: questionId },
    data: {
      userAnswer: `Voice recording: ${audio.name}`,
      audio_url: `/api/interviews/${params.id}/voice/${questionId}`,
      audio_duration: Math.ceil(audio.size / 1024),
      transcript: 'Audio recording submitted - transcription pending',
    },
  });

  return ok(updated);
}
