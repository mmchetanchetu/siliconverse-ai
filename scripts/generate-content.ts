/**
 * SiliconVerse AI - AI Content Generator
 * Generates original VLSI educational content using Groq and stores it as
 * LearningContent rows with review_status "pending".
 *
 * Prerequisite: run `npm run seed` first so domains/topics exist.
 * Run: npx tsx scripts/generate-content.ts
 */

import { PrismaClient } from '@prisma/client';
import { completeChat } from '../src/lib/llm';

const db = new PrismaClient();

const CONTENT_TOPICS = [
  { domain: 'design-verification', topicSlug: 'uvm-sequencer', level: 'intermediate' },
  { domain: 'design-verification', topicSlug: 'uvm-driver', level: 'intermediate' },
  { domain: 'design-verification', topicSlug: 'assertions-sva', level: 'intermediate' },
  { domain: 'rtl-design', topicSlug: 'fsm-design', level: 'beginner' },
  { domain: 'rtl-design', topicSlug: 'clock-domain-crossing', level: 'intermediate' },
  { domain: 'physical-design', topicSlug: 'floorplanning', level: 'beginner' },
  { domain: 'sta', topicSlug: 'setup-hold-timing', level: 'intermediate' },
  { domain: 'dft', topicSlug: 'scan-chains', level: 'beginner' },
  { domain: 'analog-layout', topicSlug: 'matching-techniques', level: 'beginner' },
  { domain: 'fpga', topicSlug: 'fpga-architecture', level: 'beginner' },
];

function parseJsonLoose(text: string): any | null {
  const trimmed = text.trim();
  const candidates = [trimmed];
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) candidates.push(fence[1].trim());
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first !== -1 && last > first) candidates.push(trimmed.slice(first, last + 1));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function generateContent() {
  console.log('Generating AI content for SiliconVerse AI...');

  for (const { domain, topicSlug, level } of CONTENT_TOPICS) {
    try {
      const domainRec = await db.domain.findUnique({ where: { slug: domain } });
      if (!domainRec) {
        console.log(`  Domain "${domain}" not found, skipping (run npm run seed first)`);
        continue;
      }

      const topicRec = await db.topic.findFirst({
        where: { domain_id: domainRec.id, slug: topicSlug },
      });
      if (!topicRec) {
        console.log(`  Topic "${topicSlug}" not found in domain "${domain}", skipping`);
        continue;
      }

      const slug = `ai-${domain}-${topicSlug}`;
      const existing = await db.learningContent.findUnique({ where: { slug } });
      if (existing) {
        console.log(`  Content already exists for "${topicRec.name}"`);
        continue;
      }

      const systemPrompt = `You are an expert VLSI educator. Generate original educational content about "${topicRec.name}" in the ${domainRec.name} domain. Level: ${level}. Write in markdown format with code examples where appropriate. Do NOT copy verbatim from any source. Return JSON with keys: title, body, key_concepts (array of strings).`;

      const response = await completeChat(
        systemPrompt,
        `Write a comprehensive but accessible article about ${topicRec.name} for a ${level} level VLSI engineer. Include code examples, diagrams described in text, and key takeaways.`
      );

      const parsed = parseJsonLoose(response);
      const article = parsed || {
        title: topicRec.name,
        body: response,
        key_concepts: [topicRec.name],
      };

      await db.learningContent.create({
        data: {
          topic_id: topicRec.id,
          title: article.title || topicRec.name,
          slug,
          content_type: 'article',
          body: article.body || 'Content generation failed',
          explanation_level: level,
          key_concepts: Array.isArray(article.key_concepts) && article.key_concepts.length
            ? article.key_concepts.map(String)
            : [topicRec.name],
          ai_generated: true,
          source_references: [],
          review_status: 'pending',
        },
      });

      console.log(`  Generated: ${topicRec.name} (${domain})`);
    } catch (err: any) {
      console.error(`  Failed for ${topicSlug}:`, err.message);
    }
  }

  console.log('AI content generation complete!');
}

generateContent()
  .catch((e) => {
    console.error('Generator error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
