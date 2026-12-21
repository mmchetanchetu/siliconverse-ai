/**
 * Seeds the Learning Hub catalog (domains, topics and approved lesson content)
 * into the database from the same typed content source the web app uses.
 *
 * Run: npm run seed   (tsx scripts/seed.ts)
 */
import { PrismaClient } from '@prisma/client';
import { LEARNING_DOMAINS } from '../src/lib/learning-content';

const db = new PrismaClient();

async function main() {
  console.log('Starting Learning Hub seed...');
  let domainCount = 0;
  let topicCount = 0;
  let contentCount = 0;

  for (const [domainIndex, domain] of LEARNING_DOMAINS.entries()) {
    const domainRow = await db.domain.upsert({
      where: { slug: domain.slug },
      update: {
        name: domain.name,
        description: domain.description,
        color: domain.color,
        icon: domain.icon,
        order_index: domainIndex,
        is_active: true,
      },
      create: {
        name: domain.name,
        slug: domain.slug,
        description: domain.description,
        color: domain.color,
        icon: domain.icon,
        order_index: domainIndex,
        is_active: true,
      },
    });
    domainCount++;

    for (const [topicIndex, topic] of domain.topics.entries()) {
      const existing = await db.topic.findFirst({
        where: { domain_id: domainRow.id, slug: topic.slug },
      });

      const topicData = {
        domain_id: domainRow.id,
        name: topic.name,
        slug: topic.slug,
        description: topic.summary,
        difficulty: topic.difficulty,
        order_index: topicIndex,
        is_active: true,
        estimated_hours: Math.max(1, Math.round(topic.estimatedMinutes / 60)),
      };

      const topicRow = existing
        ? await db.topic.update({ where: { id: existing.id }, data: topicData })
        : await db.topic.create({ data: topicData });
      topicCount++;

      const contentSlug = `${domain.slug}-${topic.slug}`;
      const contentData = {
        topic_id: topicRow.id,
        title: topic.name,
        content_type: 'article',
        body: topic.body,
        explanation_level: topic.difficulty,
        key_concepts: topic.keyConcepts,
        ai_generated: false,
        source_references: [],
        review_status: 'approved',
        published_at: new Date(),
      };

      await db.learningContent.upsert({
        where: { slug: contentSlug },
        update: contentData,
        create: { ...contentData, slug: contentSlug },
      });
      contentCount++;
    }
  }

  console.log(
    `Seed complete: ${domainCount} domains, ${topicCount} topics, ${contentCount} content items.`
  );
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
