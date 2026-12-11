import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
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

  const supabase = createServerClient();
  const fileExt = audio.name.split('.').pop() || 'webm';
  const fileName = `voice/${questionId}/${Date.now()}.${fileExt}`;
  const buffer = Buffer.from(await audio.arrayBuffer());

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from('voice-recordings')
    .upload(fileName, buffer, {
      contentType: audio.type,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    return internalError(`Upload failed: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage.from('voice-recordings').getPublicUrl(fileName);

  const transcript = `Transcribed audio from ${audio.name} (STT)`;

  let ai_analysis: any = { score: 0, transcript };
  try {
    const response = await completeChat(
      'Score this voice interview answer. Return JSON: { overall_score, technical_accuracy, completeness, confidence, communication, missing_points, suggestions, feedback }',
      `Question: ${question.questionText}\nTranscript: ${transcript}`
    );
    try {
      ai_analysis = { ...JSON.parse(response), transcript };
    } catch {
      ai_analysis = { score: 50, transcript, feedback: response };
    }
  } catch {
    ai_analysis = { score: 0, transcript, error: 'Scoring failed' };
  }

  const updated = await db.interviewQuestion.update({
    where: { id: questionId },
    data: {
      userAnswer: transcript,
      audio_url: urlData.publicUrl,
      audio_duration: Math.ceil(buffer.length / 1024),
      transcript,
      ai_analysis: ai_analysis,
      score: ai_analysis.score || 0,
    },
  });

  return ok(updated);
}
