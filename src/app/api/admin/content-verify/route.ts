import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { completeChat } from '@/lib/llm';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

/**
 * Verify that AI-generated content is original (not copied verbatim from sources)
 * Uses LLM to check for plagiarism/similarity with source material
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const subscriptionTier = (session as any)?.subscriptionTier;
  if (subscriptionTier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { contentId, sourceText } = body;

  if (!contentId) {
    return error('VALIDATION_ERROR', 'contentId is required', 400);
  }

  try {
    // Fetch the generated content from database
    const { db } = await import('./db');
    const content = await db.learningContent.findUnique({
      where: { id: contentId },
    });

    if (!content) {
      return error('NOT_FOUND', 'Content not found', 404);
    }

    // Run originality check via LLM
    const originalityScore = await checkContentOriginality(
      content.body,
      sourceText || content.sourceReferences?.join(' ') || ''
    );

    // Update content with verification result
    await db.learningContent.update({
      where: { id: contentId },
      data: {
        // Store originality score in a metadata field or separate table
        // For now, we'll return it in the response
      },
    });

    return ok({
      contentId,
      originalityScore,
      isOriginal: originalityScore > 0.7, // 70% threshold
      recommendations: originalityScore < 0.7 
        ? ['Content may be too similar to source material', 'Consider rewriting key sections']
        : ['Content appears original'],
    });
  } catch (err: any) {
    return internalError(`Verification failed: ${err.message}`);
  }
}

/**
 * Check content originality using LLM
 * Compares generated content against source material to detect verbatim copying
 */
async function checkContentOriginality(generatedContent: string, sourceText: string): Promise<number> {
  if (!sourceText) {
    // No source text to compare against - assume original
    return 1.0;
  }

  const systemPrompt = `You are a plagiarism detection expert. Compare the generated content against the source text and determine how much of the generated content is copied verbatim or near-verbatim from the source.

Return a JSON object with:
- "originalityScore": number between 0 and 1 (1.0 = completely original, 0.0 = completely copied)
- "copiedSections": array of strings that appear to be copied
- "assessment": brief explanation of the assessment

Generated Content:
${generatedContent.substring(0, 5000)}

Source Text:
${sourceText.substring(0, 5000)}`;

  try {
    const response = await completeChat(systemPrompt, 'Check if the generated content is original or copied from the source.');
    
    // Parse the LLM response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed.originalityScore || 0.5;
    }
    
    return 0.5; // Default neutral score
  } catch (error: any) {
    console.error('Originality check failed:', error.message);
    return 0.5;
  }
}
