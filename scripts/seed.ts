import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const db = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // 1. Create Domains
  const domains = await Promise.all([
    db.domain.create({ data: { name: 'Design Verification', slug: 'design-verification', color: '#38bdf8', icon: '🔍', description: 'SystemVerilog, UVM, Assertions, Coverage' } }),
    { name: 'RTL Design', slug: 'rtl-design', color: '#0ea5e9', icon: '⚡', description: 'FSM, CDC, Pipeline, Low Power' },
    { name: 'Physical Design', slug: 'physical-design', color: '#4ade80', icon: '📐', description: 'Floorplanning, Placement, CTS, Routing' },
    { name: 'STA', slug: 'sta', color: '#0ea5e9', icon: '⏱️', description: 'Setup/Hold Timing, Clock Uncertainty, OCV' },
    { domain: 'Analog Layout', slug: 'analog-layout', color: '#38bdf8', icon: '🔌', description: 'Matching Techniques, Common Centroid, Guard Rings' },
  ].map(async (d) => db.domain.create({ data: d })));

  const [dvDomain, rtlDomain, pdDomain, staDomain, analogLayoutDomain] = await Promise.all(domains);

  // 2. Create Topics
  const topics = await Promise.all([
    db.topic.create({ data: { domainId: dvDomain.id, name: 'SystemVerilog Basics', slug: 'systemverilog-basics', difficulty: 'beginner', orderIndex: 1 } }),
    db.topic.create({ data: { domainId: dvDomain.id, name: 'UVM Basics', slug: 'uvm-basics', difficulty: 'beginner', orderIndex: 2 } }),
    { name: 'Assertions', slug: 'assertions', difficulty: 'beginner', orderIndex: 3 },
    { name: 'Coverage', slug: 'coverage', difficulty: 'intermediate', orderIndex: 4 },
    { name: 'UVM Scoreboard', slug: 'uvm-scoreboard', difficulty: 'intermediate', orderIndex: 5 },
  ].map(async (t) => db.topic.create({ data: t })));

  const [svBasics, uvmBasics, assertions, coverage, scoreboard] = topics;

  // 3. Create Learning Content
  await db.learning_content.create({
    data: {
      topicId: svBasics.id,
      title: 'SystemVerilog Data Types',
      slug: 'systemverilog-data-types',
      contentType: 'article',
      body: 'SystemVerilog introduces new data types beyond Verilog...',
      explanationLevel: 'beginner',
      keyConcepts: ['logic', 'reg', 'wire', 'integer', 'string'],
      aiGenerated: true,
      sourceReferences: ['IEEE 1800-2017 Standard'],
    },
  });

  await db.learning_content.create({
    data: {
      topicId: uvmBasics.id,
      title: 'UVM Phases Explained',
      contentType: 'article',
      explanationLevel: 'beginner',
      body: 'UVM phases define the testbench lifecycle...',
      keyConcepts: ['build_phase', 'connect_phase', 'run_phase', 'report_phase'],
      ai_generated: true,
      source_references: ['UVM 1.8 User Guide'],
    },
  });

  // 4. Create Layout Challenges
  await db.layoutChallenge.create({
    data: {
      title: 'Inverter Layout',
      domain: 'analog-layout',
      difficulty: 'beginner',
      xp: 50,
      companyTag: 'synopsys',
      description: 'Draw a CMOS inverter with PMOS and NMOS',
      topics: ['analog-layout'],
    },
  });

  // 5. Create User
  const hashedPassword = await bcrypt.hash('testpassword123', 10);
  const user = await db.profile.create({
    data: {
      email: 'user@example.com',
      full_name: 'Test Engineer',
      domain: 'design-verification',
      experience_level: 'beginner',
      career_goals: ['DV Engineer at NVIDIA'],
      skills: ['SystemVerilog', 'UVM'],
      subscription_tier: 'free',
    },
  });

  console.log('✅ Seed complete:', { domains: domains.length, topics: topics.length });
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
