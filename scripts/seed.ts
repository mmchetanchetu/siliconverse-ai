/**
 * SiliconVerse AI — Database Seeder
 * Populates domains, topics, badges, and sample learning content
 * Run: npx tsx scripts/seed.ts
 */

import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  console.log('🌱 Seeding SiliconVerse AI database...');

  // ============================================
  // 1. DOMAINS
  // ============================================
  const domains = [
    { name: 'Design Verification', slug: 'design-verification', color: '#38bdf8', icon: '🔍', description: 'SystemVerilog, UVM, Assertions, Coverage, Formal Verification' },
    { name: 'RTL Design', slug: 'rtl-design', color: '#0ea5e9', icon: '⚡', description: 'FSM, Clock Domain Crossing, Pipeline, Low Power Design' },
    { name: 'Physical Design', slug: 'physical-design', color: '#4ade80', icon: '📐', description: 'Floorplanning, Placement, CTS, Routing, STA, Signoff' },
    { name: 'Analog Layout', slug: 'analog-layout', color: '#38bdf8', icon: '🔌', description: 'Matching, Common Centroid, Guard Rings, LVS, DRC, Parasitic' },
    { name: 'STA', slug: 'sta', color: '#0ea5e9', icon: '⏱️', description: 'Timing Setup/Hold, Clock Uncertainty, OCV, ECO' },
    { name: 'DFT', slug: 'dft', color: '#4ade80', icon: '🧪', description: 'Scan, ATPG, BIST, Boundary Scan' },
    { name: 'FPGA', slug: 'fpga', color: '#38bdf8', icon: '🔧', description: 'Architecture, Synthesis, Implementation, Timing Closure' },
    { name: 'Embedded Systems', slug: 'embedded', color: '#4ade80', icon: '💻', description: 'ARM, RTOS, Bare Metal, Driver Development' },
    { name: 'Computer Architecture', slug: 'architecture', color: '#0ea5e9', icon: '🏗️', description: 'Pipelining, Cache Coherency, Branch Prediction, Memory Hierarchy' },
    { name: 'SoC Design', slug: 'soc', color: '#38bdf8', icon: '🔗', description: 'Interconnect, Power Management, Verification Flow' },
    { name: 'Low Power Verification', slug: 'lowpower', color: '#4ade80', icon: '🔋', description: 'UPF, CPF, Power Aware Verification, Power Intent' },
    { name: 'Emulation & Prototyping', slug: 'emulation', color: '#0ea5e9', icon: '🖥️', description: 'Emulators, FPGA Prototyping, Hybrid Verification' },
    { name: 'Linux & Scripting for VLSI', slug: 'linux', color: '#4ade80', icon: '🐧', description: 'Bash, Tcl, Perl, Make, Build Systems' },
    { name: 'Python Automation for VLSI', slug: 'python', color: '#38bdf8', icon: '🐍', description: 'Regression, Data Analysis, Flow Automation' },
    { name: 'AI for Semiconductor Engineering', slug: 'ai-semiconductor', color: '#4ade80', icon: '🤖', description: 'ML for EDA, AI-Driven Verification, LLM for Chip Design' },
  ];

  // Capture created domains with their IDs
  const domainMap = new Map<string, string>();
  for (const d of domains) {
    const created = await db.domain.upsert({
      where: { slug: d.slug },
      update: {},
      create: d,
    });
    domainMap.set(d.slug, created.id);
  }
  console.log(`✅ ${domains.length} domains created`);

  // ============================================
  // 2. TOPICS (per domain)
  // ============================================
  const topicMap: Record<string, string[]> = {
    'design-verification': ['SystemVerilog Basics', 'OOP Concepts', 'Constraints', 'Assertions (SVA)', 'Coverage', 'UVM Phases', 'UVM Sequencer', 'UVM Driver', 'UVM Monitor', 'UVM Scoreboard', 'Sequences & Virtual Sequences', 'Register Models (RAL)', 'Formal Verification', 'Emulation'],
    'rtl-design': ['Combinational Logic', 'Sequential Logic', 'FSM Design', 'Clock Domain Crossing', 'Pipeline Design', 'Low Power Design', 'Arbiters & Bus Interfaces'],
    'physical-design': ['Floorplanning', 'Placement', 'Clock Tree Synthesis (CTS)', 'Routing', 'STA Signoff', 'Physical Verification (LVS/DRC)', 'Parasitic Extraction'],
    'analog-layout': ['Matching Techniques', 'Common Centroid', 'Guard Rings', 'LVS (Layout vs Schematic)', 'DRC (Design Rule Check)', 'Parasitic Analysis', 'ESD Protection'],
    'sta': ['Setup & Hold Timing', 'Clock Uncertainty & Jitter', 'OCV (On-Chip Variation)', 'ECO (Engineering Change Order)', 'Multi-Corner Multi-Mode', 'Clock Gating'],
    'dft': ['Scan Design', 'ATPG (Automatic Test Pattern Generation)', 'BIST (Built-In Self-Test)', 'Boundary Scan (JTAG)', 'DFT for Low Power'],
    'fpga': ['FPGA Architecture', 'Synthesis', 'Implementation', 'Timing Closure', 'Partial Reconfiguration', 'High-Level Synthesis'],
    'embedded': ['ARM Architecture', 'RTOS Fundamentals', 'Bare Metal Programming', 'Device Driver Development', 'Interrupt Handling', 'Memory Management'],
    'architecture': ['Pipelining', 'Cache Coherency', 'Branch Prediction', 'Memory Hierarchy', 'Out-of-Order Execution', 'Superscalar Architecture'],
    'soc': ['SoC Interconnect (NoC/Bus)', 'Power Management Unit', 'Verification Flow', 'Bring-up & Debug', 'Security & TrustZone'],
    'lowpower': ['UPF (Unified Power Format)', 'CPF (Common Power Format)', 'Power Aware Verification', 'Power Intent', 'Multi-VT Design', 'Clock Gating Verification'],
    'emulation': ['Emulators (Palladium/Zebu)', 'FPGA Prototyping', 'Hybrid Verification', 'Software Bring-up on Emulator', 'Emulation Debug'],
    'linux': ['Linux Basics for VLSI', 'Bash Scripting', 'Tcl Scripting', 'Perl for Automation', 'Make & Build Systems', 'Version Control (Git)'],
    'python': ['Python Automation for VLSI', 'Regression Management', 'Data Analysis (Pandas/NumPy)', 'Flow Automation', 'API Integration', 'Testbench Scripting'],
    'ai-semiconductor': ['ML for EDA Tools', 'AI-Driven Verification', 'LLM for Chip Design', 'Neural Network Accelerators', 'AI for Physical Design', 'AI for Test & DFT'],
  };

  for (const domain of domains) {
    const domainId = domainMap.get(domain.slug);
    if (!domainId) continue;
    const topics = topicMap[domain.slug] || [];
    for (let i = 0; i < topics.length; i++) {
      await db.topic.upsert({
        where: { slug: `${domain.slug}-${i + 1}` },
        update: {},
        create: {
          domainId,
          name: topics[i],
          slug: `${domain.slug}-${i + 1}`,
          description: `Learn ${topics[i]} in ${domain.name}`,
          difficulty: i < 3 ? 'beginner' : i < 6 ? 'intermediate' : 'advanced',
          prerequisiteIds: i > 0 ? [`${domain.slug}-${i}`] : [],
        },
      });
    }
  }
  console.log(`✅ Topics created for all domains`);

  // ============================================
  // 3. BADGES
  // ============================================
  const badges = [
    { name: 'First Steps', description: 'Post your first question', icon: '👋', criteria: { type: 'post_count', count: 1 } },
    { name: 'Helpful', description: 'Receive 5 upvotes on an answer', icon: '💡', criteria: { type: 'reputation', count: 5 } },
    { name: 'Interview Pro', description: 'Share 3 interview experiences', icon: '🎤', criteria: { type: 'interview_shares', count: 3 } },
    { name: 'Domain Expert', description: '100 reputation in a single domain', icon: '🎯', criteria: { type: 'domain_reputation', count: 100 } },
    { name: 'Streak Master', description: '30-day learning streak', icon: '🔥', criteria: { type: 'streak', count: 30 } },
    { name: 'VLSI Master', description: 'Complete all topics in a domain', icon: '🏆', criteria: { type: 'domain_complete', count: 1 } },
    { name: 'Early Bird', description: 'Join in the first 100 users', icon: '🐦', criteria: { type: 'early_user', count: 100 } },
  ];

  for (const b of badges) {
    await db.badge.upsert({
      where: { name: b.name },
      update: {},
      create: b,
    });
  }
  console.log(`✅ ${badges.length} badges created`);

  // ============================================
  // 4. SAMPLE LEARNING CONTENT (original, AI-generated)
  // ============================================
  const sampleContent = [
    {
      domainSlug: 'design-verification',
      topicSlug: 'design-verification-1', // SystemVerilog Basics
      title: 'SystemVerilog Data Types & Structures',
      explanationLevel: 'beginner',
      body: `# SystemVerilog Data Types

SystemVerilog enhances Verilog with new data types for better design and verification.

## Static vs Automatic

\`\`\`systemverilog
module example;
  static int count = 0;      // Retains value across calls
  automatic int temp = 0;    // Fresh value each call
endmodule
\`\`\`

## Key Data Types

- **logic** - 4-state type (0, 1, x, z), replaces reg/wire
- **int** - 32-bit integer
- **bit** - 1-bit or packed vector, 2-state only
- **byte** - 8-bit signed
- **shortint** - 16-bit signed
- **longint** - 64-bit signed
- **string** - Variable-length string

## Arrays

\`\`\`systemverilog
logic [7:0] mem [0:255];     // Fixed-size array
int dynamic[];                 // Dynamic array
int queue[$];                  // Queue (push/pop)
\`\`\`

## Structures

\`\`\`systemverilog
typedef struct packed {
  logic valid;
  logic [31:0] data;
} transaction_t;

transaction_t tx;
\`\`\`

## Enums

\`\`\`systemverilog
typedef enum logic [1:0] {
  IDLE = 2'b00,
  ACTIVE = 2'b01,
  DONE = 2'b10
} state_t;
\`\`\`

## Key Concepts

- Always use **logic** instead of reg/wire
- Use **enum** for state machines
- Use **struct** for grouped data
- **logic** is 4-state; **bit** is 2-state (simulation performance)
`,
      keyConcepts: ['logic', 'data types', 'enum', 'struct', 'array'],
    },
    {
      domainSlug: 'design-verification',
      topicSlug: 'design-verification-4', // Assertions
      title: 'Introduction to SystemVerilog Assertions (SVA)',
      explanationLevel: 'intermediate',
      body: `# SystemVerilog Assertions (SVA)

Assertions are properties that describe expected design behavior. If violated, the simulator reports an error.

## Immediate Assertions

\`\`\`systemverilog
always @(posedge clk) begin
  assert (req -> ##1 gnt) else $error("Grant not received after request");
end
\`\`\`

## Concurrent Assertions

\`\`\`systemverilog
property req_gnt;
  @(posedge clk) req |-> ##1 gnt;
endproperty

assert property (req_gnt);
\`\`\`

## Coverage

\`\`\`systemverilog
covergroup cg @(posedge clk);
  req_cp: coverpoint req;
  gnt_cp: coverpoint gnt;
  req_gnt_cross: cross req_cp, gnt_cp;
endgroup
\`\`\`

## Key Concepts

- **Immediate** - Executes in procedural context
- **Concurrent** - Evaluates over time (clocked)
- **|->** - Overlap implication
- **|=>** - Non-overlap implication
- **##N** - Delay N clock cycles
`,
      keyConcepts: ['assertions', 'SVA', 'immediate', 'concurrent', 'coverage'],
    },
  ];

  for (const sc of sampleContent) {
    const domain = await db.domain.findUnique({ where: { slug: sc.domainSlug } });
    const topic = await db.topic.findFirst({ where: { slug: sc.topicSlug, domainId: domain?.id } });
    if (domain && topic) {
      await db.learningContent.upsert({
        where: { slug: `sample-${sc.topicSlug}` },
        update: {},
        create: {
          topicId: topic.id,
          title: sc.title,
          slug: `sample-${sc.topicSlug}`,
          contentType: 'article',
          body: sc.body,
          explanationLevel: sc.explanationLevel,
          keyConcepts: sc.keyConcepts,
          aiGenerated: true,
          sourceReferences: [],
        },
      });
    }
  }
  console.log(`✅ ${sampleContent.length} sample content items created`);

  console.log('🎉 Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
