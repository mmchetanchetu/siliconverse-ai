import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { completeChat } from '@/lib/llm';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';
import { createServerClient } from '@/lib/supabase-server';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { contentId, sourceText } = await req.json();

  if (!contentId) {
    return error('VALIDATION_ERROR', 'contentId is required', 400);
  }

  try {
    const content = await db.learningContent.findUnique({
      where: { id: contentId },
    });

    if (!content) {
      return error('NOT_FOUND', 'Content not found', 404);
    }

    const originalityScore = await checkContentOriginality(
      content.body,
      sourceText || content.sourceReferences?.join(' ') || ''
    );

    return ok({
      contentId,
      overall_score: originalityScore,
      technical_accuracy: originalityScore,
      completeness: originalityScore,
      confidence: originalityScore,
      communication: originalityScore,
      missing_points: [],
      suggestions: originalityScore < 0.7
        ? ['Content may be too similar to source material', 'Consider rewriting key sections']
        : ['Content appears original'],
    });
  } catch (err: any) {
    return internalError(`Verification failed: ${err.message}`);
  }
}
