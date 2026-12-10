import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const audio = formData.get('audio') as File;
    const questionId = formData.get('question_id') as string;

    if (!audio) {
      return NextResponse.json({ error: 'Audio file required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Upload to Supabase Storage
    const fileExt = audio.name.split('.').pop() || 'webm';
    const fileName = `voice/${questionId || 'unknown'}/${Date.now()}.${fileExt}`;
    const buffer = Buffer.from(await audio.arrayBuffer());

    const { data, error } = await supabase.storage
      .from('voice-recordings')
      .upload(fileName, buffer, {
        contentType: audio.type,
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: urlData } = supabase.storage
      .from('voice-recordings')
      .getPublicUrl(fileName);

    return NextResponse.json({ audioUrl: urlData.publicUrl, path: data.path });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
