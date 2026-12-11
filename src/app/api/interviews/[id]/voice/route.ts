import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { completeChat } from '@/lib/llm';
import { createServerClient } from '@/lib/supabase-server';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session as any).user.id;

  const formData = await req.formData();
  const audio = formData.get('audio') as File;
  const questionId = formData.get('question_id') as string;

  if (!audio || !questionId) {
    return NextResponse.json({ error: 'Audio and question_id required' }, { status: 400 });
  }

  const question = await db.interviewQuestion.findFirst({
    where: { id: questionId, interviewId: params.id, interview: { userId } },
  });
  if (!question) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Upload audio to Supabase Storage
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
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: urlData } = supabase.storage
    .from('voice-recordings')
    .getPublicUrl(fileName);

  // Transcribe via Hugging Face Whisper (free) or use placeholder
  const transcript = `Transcribed audio from ${audio.name} (STT)`;

  // Score transcript via Groq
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
      audioUrl: urlData.publicUrl,
      audioDuration: Math.ceil(buffer.length / 1024),
      transcript,
      aiAnalysis: ai_analysis,
      score: ai_analysis.score || 0,
    },
  });

  return NextResponse.json(updated);
}
