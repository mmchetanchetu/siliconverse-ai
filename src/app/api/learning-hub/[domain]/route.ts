import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, created, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { domain: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { searchParams } = new URL(req.url);
  const difficulty = searchParams.get('difficulty');
  const contentType = searchParams.get('contentType');
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [content, total] = await Promise.all([
      db.learning_content.findMany({
        where: {
          topic: {
            domain: {
              slug: params.domain,
            },
          },
          explanation_level: difficulty || undefined,
          content_type: contentType || undefined,
        },
        include: {
          topic: {
            select: {
              name: true,
              slug: true,
              difficulty: true,
            },
          },
        },
        orderBy: { views_count: 'desc', created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.learning_content.count({
        where: {
          topic: {
            domain: {
              slug: params.domain,
            },
          },
          explanation_level: difficulty || undefined,
          content_type: contentType || undefined,
        },
      }),
    ]);

    return ok({
      content,
      meta: {
        count: content.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
        domain: params.domain,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch learning content: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { domain: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { title, content_type, body: content_body, explanation_level, key_concepts, source_references } = body;

  if (!title || !content_type || !explanation_level || !body) {
    return error('VALIDATION_ERROR', 'Missing required fields: title, content_type, explanation_level, body', 400);
  }

  try {
    const domain = await db.domain.findUnique({
      where: { slug: params.domain },
    });

    if (!domain) {
      return error('NOT_FOUND', 'Domain not found', 404);
    }

    // Find or create a topic based on domain (simplified - in production, user would select topic)
    let topic = await db.topic.findFirst({
      where: {
        domain_id: domain.id,
        slug: title.toLowerCase().replace(/\s+/g, '-'),
      },
    });

    if (!topic) {
      topic = await db.topic.create({
        data: {
          domain_id: domain.id,
          name: title,
          slug: title.toLowerCase().replace(/\s+/g, '-'),
          difficulty: explanation_level,
          order_index: 1,
        },
      });
    }

    const content = await db.learning_content.create({
      data: {
        topic_id: topic.id,
        title,
        slug: title.toLowerCase().replace(/\s+/g, '-'),
        content_type,
        body: content_body,
        explanation_level,
        key_concepts: key_concepts || [],
        ai_generated: false,
        source_references: source_references || [],
      },
    });

    return created(content);
  } catch (err: any) {
    return internalError(`Failed to create content: ${err.message}`);
  }
}
