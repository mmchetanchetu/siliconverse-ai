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

  const formData = await req.formData();
  const audio = formData.get('audio') as File;
  const questionId = (formData.get('question_id') || formData.get('questionId')) as string;

  if (!audio || !questionId) {
    return error('VALIDATION_ERROR', 'Audio and question_id required', 400);
  }

  try {
    const question = await db.interviewQuestion.findFirst({
      where: {
        id: questionId,
        interview_id: params.id,
        interview: { is: { user_id: userId } },
      },
    });
    if (!question) return error('NOT_FOUND', 'Question not found', 404);

    const updated = await db.interviewQuestion.update({
      where: { id: questionId },
      data: {
        user_answer: `Voice recording: ${audio.name}`,
        audio_url: `/api/interviews/${params.id}/voice/${questionId}`,
        audio_duration: Math.max(1, Math.ceil(audio.size / 16000)),
        transcript: 'Audio recording submitted - transcription pending',
      },
    });

    return ok({
      transcript: updated.transcript,
      score: updated.score,
      ai_analysis: updated.ai_analysis,
      question: updated,
    });
  } catch (err: any) {
    return internalError(`Voice submission failed: ${err.message}`);
  }
}
