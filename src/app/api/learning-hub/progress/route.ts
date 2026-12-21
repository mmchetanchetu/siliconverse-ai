import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';
import { getFlatTopic, getLearningDomain, getTopicsForDomain } from '@/lib/learning-content';

/**
 * GET /api/learning-hub/progress
 * Returns the signed-in user's completed topics as "<domainSlug>:<topicSlug>" keys.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id;
  if (!userId) return unauthorized();

  try {
    const rows = await db.userProgress.findMany({
      where: {
        user_id: userId,
        status: 'completed',
        topic_id: { not: null },
      },
      include: {
        topic: {
          include: { domain: true },
        },
      },
    });

    const completed = rows
      .filter((r) => r.topic?.domain?.slug)
      .map((r) => `${r.topic!.domain.slug}:${r.topic!.slug}`);

    return ok({ completed });
  } catch (err: any) {
    return internalError(`Failed to load progress: ${err.message}`);
  }
}

/**
 * POST /api/learning-hub/progress
 * Body: { domain, topicSlug, completed }
 * Marks a catalog topic as completed/incomplete for the signed-in user,
 * creating the Domain/Topic rows on demand so UserProgress keeps referential integrity.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id;
  if (!userId) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain, topicSlug, completed } = body || {};
  if (typeof domain !== 'string' || typeof topicSlug !== 'string' || typeof completed !== 'boolean') {
    return error('VALIDATION_ERROR', 'domain, topicSlug and completed (boolean) are required', 400);
  }

  const flatTopic = getFlatTopic(domain, topicSlug);
  const domainMeta = getLearningDomain(domain);
  if (!flatTopic || !domainMeta) {
    return error('NOT_FOUND', 'Unknown learning topic', 404);
  }

  try {
    const domainRow = await db.domain.upsert({
      where: { slug: domainMeta.slug },
      update: {},
      create: {
        name: domainMeta.name,
        slug: domainMeta.slug,
        description: domainMeta.description,
        color: domainMeta.color,
        icon: domainMeta.icon,
      },
    });

    let topicRow = await db.topic.findFirst({
      where: { domain_id: domainRow.id, slug: flatTopic.slug },
    });

    if (completed) {
      if (!topicRow) {
        topicRow = await db.topic.create({
          data: {
            domain_id: domainRow.id,
            name: flatTopic.name,
            slug: flatTopic.slug,
            description: flatTopic.summary,
            difficulty: flatTopic.difficulty,
            estimated_hours: Math.max(1, Math.round(flatTopic.estimatedMinutes / 60)),
            order_index: getTopicsForDomain(domain).findIndex((t) => t.slug === topicSlug),
          },
        });
      }

      const existing = await db.userProgress.findFirst({
        where: { user_id: userId, topic_id: topicRow.id },
      });

      if (existing) {
        await db.userProgress.update({
          where: { id: existing.id },
          data: { status: 'completed', last_accessed: new Date() },
        });
      } else {
        await db.userProgress.create({
          data: {
            user_id: userId,
            topic_id: topicRow.id,
            status: 'completed',
            last_accessed: new Date(),
          },
        });
      }
    } else if (topicRow) {
      await db.userProgress.deleteMany({
        where: { user_id: userId, topic_id: topicRow.id },
      });
    }

    return ok({ key: `${domain}:${topicSlug}`, completed });
  } catch (err: any) {
    return internalError(`Failed to update progress: ${err.message}`);
  }
}
