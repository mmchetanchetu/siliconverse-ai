/**
 * SiliconVerse AI — AI Content Generator
 * Generates original VLSI educational content using Groq (free LLM)
 * Stores structured content in Supabase via Prisma
 * Run: npx tsx scripts/generate-content.ts
 */

import { PrismaClient } from '@prisma/client';
import { completeChat } from '../src/lib/llm';

const db = new PrismaClient();

const CONTENT_TOPICS = [
  { domain: 'design-verification', topic: 'UVM Sequencer', level: 'beginner' },
  { domain: 'design-verification', topic: 'UVM Driver', level: 'beginner' },
  { domain: 'design-verification', topic: 'Assertions (SVA)', level: 'intermediate' },
  { domain: 'rtl-design', topic: 'FSM Design', level: 'beginner' },
  { domain: 'rtl-design', topic: 'Clock Domain Crossing', level: 'intermediate' },
  { domain: 'physical-design', topic: 'Floorplanning', level: 'beginner' },
  { domain: 'sta', topic: 'Setup & Hold Timing', level: 'intermediate' },
  { domain: 'dft', topic: 'Scan Design', level: 'beginner' },
  { domain: 'analog-layout', topic: 'Matching Techniques', level: 'beginner' },
  { domain: 'fpga', topic: 'FPGA Architecture', level: 'beginner' },
];

async function generateContent() {
  console.log('🤖 Generating AI content for SiliconVerse AI...');

  for (const { domain, topic, level } of CONTENT_TOPICS) {
    try {
      const domainRec = await db.domain.findUnique({ where: { slug: domain } });
      if (!domainRec) {
        console.log(`⚠️  Domain "${domain}" not found, skipping`);
        continue;
      }

      const topicRec = await db.topic.findFirst({
        where: { domainId: domainRec.id, name: { contains: topic.split(' ')[0] } },
      });
      if (!topicRec) {
        console.log(`⚠️  Topic "${topic}" not found in domain "${domain}", skipping`);
        continue;
      }

      // Check if content already exists
      const existing = await db.learningContent.findFirst({
        where: { topicId: topicRec.id, title: { contains: topic } },
      });
      if (existing) {
        console.log(`⏭️  Content already exists for "${topic}"`);
        continue;
      }

      const systemPrompt = `You are an expert VLSI educator. Generate original educational content about "${topic}" in the ${domain} domain. Level: ${level}. Write in markdown format with code examples where appropriate. Do NOT copy verbatim from any source. Return JSON with keys: title, body, key_concepts (array of strings).`;

      const response = await completeChat(
        systemPrompt,
        `Write a comprehensive but accessible article about ${topic} for a ${level} level VLSI engineer. Include code examples, diagrams described in text, and key takeaways.`
      );

      let parsed: any;
      try {
        parsed = JSON.parse(response);
      } catch {
        parsed = {
          title: topic,
          body: response,
          key_concepts: [topic],
        };
      }

      await db.learningContent.create({
        data: {
          topicId: topicRec.id,
          title: parsed.title || topic,
          slug: `ai-${domain}-${topic.toLowerCase().replace(/\s+/g, '-')}`,
          contentType: 'article',
          body: parsed.body || 'Content generation failed',
          explanationLevel: level,
          keyConcepts: Array.isArray(parsed.key_concepts) ? parsed.key_concepts : [topic],
          aiGenerated: true,
          sourceReferences: [],
        },
      });

      console.log(`✅ Generated: ${topic} (${domain})`);
    } catch (err: any) {
      console.error(`❌ Failed for ${topic}:`, err.message);
    }
  }

  console.log('🎉 AI content generation complete!');
}

generateContent()
  .catch((e) => {
    console.error('❌ Generator error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
