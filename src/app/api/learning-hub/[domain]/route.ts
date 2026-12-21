import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, created, error, unauthorized, internalError } from '@/lib/api-response';

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'content';
}

export async function GET(
  req: NextRequest,
  { params }: { params: { domain: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const { searchParams } = new URL(req.url);
  const difficulty = searchParams.get('difficulty');
  const contentType = searchParams.get('contentType');
  const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10) || 20, 100);
  const offset = parseInt(searchParams.get('offset') || '0', 10) || 0;

  const where = {
    review_status: 'approved',
    topic: {
      domain: { slug: params.domain },
    },
    explanation_level: difficulty || undefined,
    content_type: contentType || undefined,
  };

  try {
    const [content, total] = await Promise.all([
      db.learningContent.findMany({
        where,
        include: {
          topic: {
            select: {
              name: true,
              slug: true,
              difficulty: true,
              domain: { select: { name: true, slug: true } },
            },
          },
        },
        orderBy: [{ views_count: 'desc' }, { created_at: 'desc' }],
        take: limit,
        skip: offset,
      }),
      db.learningContent.count({ where }),
    ]);

    return ok(
      { content, domain: params.domain },
      {
        count: content.length,
        cursor: offset + limit < total ? String(offset + limit) : null,
        hasNextPage: offset + limit < total,
      }
    );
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

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { title, content_type, body: content_body, explanation_level, key_concepts, source_references } = body || {};

  if (!title || !content_type || !explanation_level || !content_body) {
    return error('VALIDATION_ERROR', 'Missing required fields: title, content_type, explanation_level, body', 400);
  }

  try {
    const domain = await db.domain.findUnique({
      where: { slug: params.domain },
    });

    if (!domain) {
      return error('NOT_FOUND', 'Domain not found', 404);
    }

    const topicSlug = slugify(title);
    let topic = await db.topic.findFirst({
      where: {
        domain_id: domain.id,
        slug: topicSlug,
      },
    });

    if (!topic) {
      topic = await db.topic.create({
        data: {
          domain_id: domain.id,
          name: title,
          slug: topicSlug,
          difficulty: explanation_level,
          order_index: 1,
        },
      });
    }

    // LearningContent.slug is globally unique — namespace it by domain + topic.
    const baseSlug = `${params.domain}-${topicSlug}`;
    let contentSlug = baseSlug;
    for (let i = 2; await db.learningContent.findUnique({ where: { slug: contentSlug } }); i++) {
      contentSlug = `${baseSlug}-${i}`;
    }

    const content = await db.learningContent.create({
      data: {
        topic_id: topic.id,
        title,
        slug: contentSlug,
        content_type,
        body: content_body,
        explanation_level,
        key_concepts: Array.isArray(key_concepts) ? key_concepts : [],
        ai_generated: false,
        source_references: Array.isArray(source_references) ? source_references : [],
        review_status: 'pending',
      },
    });

    return created(content);
  } catch (err: any) {
    return internalError(`Failed to create content: ${err.message}`);
  }
}
