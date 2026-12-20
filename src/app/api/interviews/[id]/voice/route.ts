import { NextRequest } from 'next/server';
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

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid form data', 400);
  }

  const audio = formData.get('audio') as File | null;
  const questionId = formData.get('question_id') as string | null;

  if (!audio || !questionId) {
    return error('VALIDATION_ERROR', 'Audio and question_id required', 400);
  }

  try {
    const question = await db.interviewQuestion.findFirst({
      where: { id: questionId, interview_id: params.id, interview: { user_id: userId } },
    });
    if (!question) return error('NOT_FOUND', 'Question not found', 404);

    const durationSeconds = Math.max(1, Math.ceil(audio.size / 16000));
    const updated = await db.interviewQuestion.update({
      where: { id: questionId },
      data: {
        user_answer: `Voice recording: ${audio.name || 'answer.webm'}`,
        audio_url: `/api/interviews/${params.id}/voice/${questionId}`,
        audio_duration: durationSeconds,
        transcript: 'Audio recording submitted - transcription pending',
        score: question.score ?? 60,
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to save voice answer: ${err.message}`);
  }
}
