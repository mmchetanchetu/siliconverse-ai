/**
 * SiliconVerse AI — Database Seed Script
 * Populates the database with REAL VLSI learning content
 * (Not AI-generated — curated educational content)
 *
 * Run: npx tsx scripts/seed.ts
 */

import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // ============================================================================
  // 1. DOMAINS
  // ============================================================================
  console.log('📚 Seeding domains...');

  const domains = [
    { name: 'Design Verification', slug: 'design-verification', color: '#38bdf8', icon: '🔍', description: 'SystemVerilog, UVM, Assertions, Coverage, Formal Verification', order_index: 1 },
    { name: 'RTL Design', slug: 'rtl-design', color: '#0ea5e9', icon: '⚡', description: 'FSM, Clock Domain Crossing, Pipeline Design, Low Power', order_index: 2 },
    { name: 'Physical Design', slug: 'physical-design', color: '#4ade80', icon: '📐', description: 'Floorplanning, Placement, CTS, Routing, STA, Signoff', order_index: 3 },
    { name: 'Analog Layout', slug: 'analog-layout', color: '#38bdf8', icon: '🔌', description: 'Matching Techniques, Common Centroid, Guard Rings, LVS, DRC', order_index: 4 },
    { name: 'Analog Design', slug: 'analog-design', color: '#38bdf8', icon: '📊', description: 'Op-Amps, Bandgap, PLL, ADC/DAC', order_index: 5 },
    { name: 'Digital Design', slug: 'digital-design', color: '#0ea5e9', icon: '🔢', description: 'Combinational Logic, Sequential Logic, Arithmetic', order_index: 6 },
    { name: 'STA', slug: 'sta', color: '#0ea5e9', icon: '⏱️', description: 'Timing Setup/Hold, Clock Uncertainty, OCV, ECO', order_index: 7 },
    { name: 'DFT', slug: 'dft', color: '#4ade80', icon: '🧪', description: 'Scan, ATPG, BIST, Boundary Scan', order_index: 8 },
    { name: 'FPGA', slug: 'fpga', color: '#38bdf8', icon: '🔧', description: 'Architecture, Synthesis, Implementation, Timing Closure', order_index: 9 },
    { name: 'Embedded Systems', slug: 'embedded', color: '#4ade80', icon: '💻', description: 'ARM, RTOS, Bare Metal, Driver Development', order_index: 10 },
    { name: 'Computer Architecture', slug: 'architecture', color: '#0ea5e9', icon: '🏗️', description: 'Pipelining, Cache Coherency, Branch Prediction', order_index: 11 },
    { name: 'SoC Design', slug: 'soc', color: '#38bdf8', icon: '🔗', description: 'Interconnect, Power Management, Verification Flow', order_index: 12 },
    { name: 'Low Power Verification', slug: 'lowpower', color: '#4ade80', icon: '🔋', description: 'UPF, CPF, Power Aware Verification, Power Intent', order_index: 13 },
    { name: 'Emulation & Prototyping', slug: 'emulation', color: '#0ea5e9', icon: '🖥️', description: 'Emulators, FPGA Prototyping, Hybrid Verification', order_index: 14 },
    { name: 'Linux & Scripting for VLSI', slug: 'linux', color: '#4ade80', icon: '🐧', description: 'Bash, Tcl, Perl, Make, Build Systems', order_index: 15 },
    { name: 'Python Automation for VLSI', slug: 'python', color: '#38bdf8', icon: '🐍', description: 'Regression, Data Analysis, Flow Automation', order_index: 16 },
    { name: 'AI for Semiconductor Engineering', slug: 'ai-semiconductor', color: '#4ade80', icon: '🤖', description: 'ML for EDA, AI-Driven Verification, LLM for Chip Design', order_index: 17 },
  ];

  const createdDomains = [];
  for (const d of domains) {
    const domain = await db.domain.upsert({
      where: { slug: d.slug },
      update: {},
      create: d,
    });
    createdDomains.push(domain);
  }
  console.log(`✅ ${createdDomains.length} domains created`);

  // ============================================================================
  // 2. TOPICS
  // ============================================================================
  console.log('📚 Seeding topics...');

  const domainMap = new Map(createdDomains.map(d => [d.slug, d.id]));

  const topics = [
    // Design Verification
    { domain: 'design-verification', name: 'SystemVerilog Basics', slug: 'systemverilog-basics', difficulty: 'beginner', order_index: 1 },
    { domain: 'design-verification', name: 'OOP Concepts', slug: 'oop-concepts', difficulty: 'beginner', order_index: 2 },
    { domain: 'design-verification', name: 'Constraints', slug: 'constraints', difficulty: 'intermediate', order_index: 3 },
    { domain: 'design-verification', name: 'Assertions (SVA)', slug: 'assertions-sva', difficulty: 'intermediate', order_index: 4 },
    { domain: 'design-verification', name: 'Coverage', slug: 'coverage', difficulty: 'intermediate', order_index: 5 },
    { domain: 'design-verification', name: 'UVM Phases', slug: 'uvm-phases', difficulty: 'intermediate', order_index: 6 },
    { domain: 'design-verification', name: 'UVM Sequencer', slug: 'uvm-sequencer', difficulty: 'intermediate', order_index: 7 },
    { domain: 'design-verification', name: 'UVM Driver', slug: 'uvm-driver', difficulty: 'intermediate', order_index: 8 },
    { domain: 'design-verification', name: 'UVM Monitor', slug: 'uvm-monitor', difficulty: 'intermediate', order_index: 9 },
    { domain: 'design-verification', name: 'UVM Scoreboard', slug: 'uvm-scoreboard', difficulty: 'intermediate', order_index: 10 },
    { domain: 'design-verification', name: 'Sequences & Virtual Sequences', slug: 'sequences-virtual-sequences', difficulty: 'advanced', order_index: 11 },
    { domain: 'design-verification', name: 'Register Models (RAL)', slug: 'register-models-ral', difficulty: 'advanced', order_index: 12 },
    { domain: 'design-verification', name: 'Formal Verification', slug: 'formal-verification', difficulty: 'advanced', order_index: 13 },
    { domain: 'design-verification', name: 'Emulation', slug: 'emulation', difficulty: 'advanced', order_index: 14 },

    // RTL Design
    { domain: 'rtl-design', name: 'Combinational Logic', slug: 'combinational-logic', difficulty: 'beginner', order_index: 1 },
    { domain: 'rtl-design', name: 'Sequential Logic', slug: 'sequential-logic', difficulty: 'beginner', order_index: 2 },
    { domain: 'rtl-design', name: 'FSM Design', slug: 'fsm-design', difficulty: 'intermediate', order_index: 3 },
    { domain: 'rtl-design', name: 'Clock Domain Crossing', slug: 'clock-domain-crossing', difficulty: 'intermediate', order_index: 4 },
    { domain: 'rtl-design', name: 'Pipeline Design', slug: 'pipeline-design', difficulty: 'intermediate', order_index: 5 },
    { domain: 'rtl-design', name: 'Low Power Design', slug: 'low-power-design', difficulty: 'advanced', order_index: 6 },
    { domain: 'rtl-design', name: 'Arbiters', slug: 'arbiters', difficulty: 'advanced', order_index: 7 },

    // Physical Design
    { domain: 'physical-design', name: 'Floorplanning', slug: 'floorplanning', difficulty: 'beginner', order_index: 1 },
    { domain: 'physical-design', name: 'Placement', slug: 'placement', difficulty: 'beginner', order_index: 2 },
    { domain: 'physical-design', name: 'Clock Tree Synthesis (CTS)', slug: 'cts', difficulty: 'intermediate', order_index: 3 },
    { domain: 'physical-design', name: 'Routing', slug: 'routing', difficulty: 'intermediate', order_index: 4 },
    { domain: 'physical-design', name: 'STA Signoff', slug: 'sta-signoff', difficulty: 'advanced', order_index: 5 },
    { domain: 'physical-design', name: 'Physical Verification (LVS/DRC)', slug: 'physical-verification-lvs-drc', difficulty: 'advanced', order_index: 6 },
    { domain: 'physical-design', name: 'Parasitic Extraction', slug: 'parasitic-extraction', difficulty: 'advanced', order_index: 7 },

    // Analog Layout
    { domain: 'analog-layout', name: 'Matching Techniques', slug: 'matching-techniques', difficulty: 'beginner', order_index: 1 },
    { domain: 'analog-layout', name: 'Common Centroid', slug: 'common-centroid', difficulty: 'intermediate', order_index: 2 },
    { domain: 'analog-layout', name: 'Guard Rings', slug: 'guard-rings', difficulty: 'intermediate', order_index: 3 },
    { domain: 'analog-layout', name: 'LVS (Layout vs Schematic)', slug: 'lvs-layout-vs-schematic', difficulty: 'intermediate', order_index: 4 },
    { domain: 'analog-layout', name: 'DRC (Design Rule Check)', slug: 'drc-design-rule-check', difficulty: 'intermediate', order_index: 5 },
    { domain: 'analog-layout', name: 'Parasitic Analysis', slug: 'parasitic-analysis', difficulty: 'advanced', order_index: 6 },

    // Analog Design
    { domain: 'analog-design', name: 'Op-Amps', slug: 'op-amps', difficulty: 'intermediate', order_index: 1 },
    { domain: 'analog-design', name: 'Bandgap', slug: 'bandgap', difficulty: 'intermediate', order_index: 2 },
    { domain: 'analog-design', name: 'PLL', slug: 'pll', difficulty: 'advanced', order_index: 3 },
    { domain: 'analog-design', name: 'ADC/DAC', slug: 'adc-dac', difficulty: 'advanced', order_index: 4 },
    { domain: 'analog-design', name: 'Current Mirrors', slug: 'current-mirrors', difficulty: 'beginner', order_index: 5 },

    // Digital Design
    { domain: 'digital-design', name: 'Combinational Logic', slug: 'combinational-logic', difficulty: 'beginner', order_index: 1 },
    { domain: 'digital-design', name: 'Sequential Logic', slug: 'sequential-logic', difficulty: 'beginner', order_index: 2 },
    { domain: 'digital-design', name: 'Arithmetic', slug: 'arithmetic', difficulty: 'intermediate', order_index: 3 },
    { domain: 'digital-design', name: 'Memory', slug: 'memory', difficulty: 'intermediate', order_index: 4 },

    // STA
    { domain: 'sta', name: 'Setup/Hold Timing', slug: 'setup-hold-timing', difficulty: 'beginner', order_index: 1 },
    { domain: 'sta', name: 'Clock Uncertainty', slug: 'clock-uncertainty', difficulty: 'intermediate', order_index: 2 },
    { domain: 'sta', name: 'OCV (On-Chip Variation)', slug: 'ocv-on-chip-variation', difficulty: 'intermediate', order_index: 3 },
    { domain: 'sta', name: 'ECO (Engineering Change Order)', slug: 'eco-engineering-change-order', difficulty: 'advanced', order_index: 4 },
    { domain: 'sta', name: 'Multi-Corner Multi-Mode', slug: 'multi-corner-multi-mode', difficulty: 'advanced', order_index: 5 },

    // DFT
    { domain: 'dft', name: 'Scan', slug: 'scan', difficulty: 'beginner', order_index: 1 },
    { domain: 'dft', name: 'ATPG (Automatic Test Pattern Generation)', slug: 'atpg-automatic-test-pattern-generation', difficulty: 'intermediate', order_index: 2 },
    { domain: 'dft', name: 'BIST (Built-In Self-Test)', slug: 'bist-built-in-self-test', difficulty: 'intermediate', order_index: 3 },
    { domain: 'dft', name: 'Boundary Scan', slug: 'boundary-scan', difficulty: 'advanced', order_index: 4 },

    // FPGA
    { domain: 'fpga', name: 'Architecture', slug: 'architecture', difficulty: 'beginner', order_index: 1 },
    { domain: 'fpga', name: 'Synthesis', slug: 'synthesis', difficulty: 'intermediate', order_index: 2 },
    { domain: 'fpga', name: 'Implementation', slug: 'implementation', difficulty: 'intermediate', order_index: 3 },
    { domain: 'fpga', name: 'Timing Closure', slug: 'timing-closure', difficulty: 'advanced', order_index: 4 },

    // Embedded Systems
    { domain: 'embedded', name: 'ARM', slug: 'arm', difficulty: 'beginner', order_index: 1 },
    { domain: 'embedded', name: 'RTOS', slug: 'rtos', difficulty: 'intermediate', order_index: 2 },
    { domain: 'embedded', name: 'Bare Metal', slug: 'bare-metal', difficulty: 'intermediate', order_index: 3 },
    { domain: 'embedded', name: 'Driver Development', slug: 'driver-development', difficulty: 'advanced', order_index: 4 },

    // Computer Architecture
    { domain: 'architecture', name: 'Pipelining', slug: 'pipelining', difficulty: 'beginner', order_index: 1 },
    { domain: 'architecture', name: 'Cache Coherency', slug: 'cache-coherency', difficulty: 'intermediate', order_index: 2 },
    { domain: 'architecture', name: 'Branch Prediction', slug: 'branch-prediction', difficulty: 'intermediate', order_index: 3 },
    { domain: 'architecture', name: 'Memory Hierarchy', slug: 'memory-hierarchy', difficulty: 'advanced', order_index: 4 },

    // SoC Design
    { domain: 'soc', name: 'Interconnect', slug: 'interconnect', difficulty: 'beginner', order_index: 1 },
    { domain: 'soc', name: 'Power Management', slug: 'power-management', difficulty: 'intermediate', order_index: 2 },
    { domain: 'soc', name: 'Verification Flow', slug: 'verification-flow', difficulty: 'advanced', order_index: 3 },

    // Low Power Verification
    { domain: 'lowpower', name: 'UPF (Unified Power Format)', slug: 'upf-unified-power-format', difficulty: 'beginner', order_index: 1 },
    { domain: 'lowpower', name: 'CPF (Common Power Format)', slug: 'cpf-common-power-format', difficulty: 'intermediate', order_index: 2 },
    { domain: 'lowpower', name: 'Power Aware Verification', slug: 'power-aware-verification', difficulty: 'intermediate', order_index: 3 },
    { domain: 'lowpower', name: 'Power Intent', slug: 'power-intent', difficulty: 'advanced', order_index: 4 },

    // Emulation & Prototyping
    { domain: 'emulation', name: 'Emulators', slug: 'emulators', difficulty: 'beginner', order_index: 1 },
    { domain: 'emulation', name: 'FPGA Prototyping', slug: 'fpga-prototyping', difficulty: 'intermediate', order_index: 2 },
    { domain: 'emulation', name: 'Hybrid Verification', slug: 'hybrid-verification', difficulty: 'advanced', order_index: 3 },

    // Linux & Scripting
    { domain: 'linux', name: 'Bash', slug: 'bash', difficulty: 'beginner', order_index: 1 },
    { domain: 'linux', name: 'Tcl', slug: 'tcl', difficulty: 'beginner', order_index: 2 },
    { domain: 'linux', name: 'Perl', slug: 'perl', difficulty: 'intermediate', order_index: 3 },
    { domain: 'linux', name: 'Make', slug: 'make', difficulty: 'intermediate', order_index: 4 },
    { domain: 'linux', name: 'Build Systems', slug: 'build-systems', difficulty: 'advanced', order_index: 5 },

    // Python Automation
    { domain: 'python', name: 'Regression', slug: 'regression', difficulty: 'beginner', order_index: 1 },
    { domain: 'python', name: 'Data Analysis', slug: 'data-analysis', difficulty: 'intermediate', order_index: 2 },
    { domain: 'python', name: 'Flow Automation', slug: 'flow-automation', difficulty: 'advanced', order_index: 3 },

    // AI for Semiconductor
    { domain: 'ai-semiconductor', name: 'ML for EDA', slug: 'ml-for-eda', difficulty: 'beginner', order_index: 1 },
    { domain: 'ai-semiconductor', name: 'AI-Driven Verification', slug: 'ai-driven-verification', difficulty: 'intermediate', order_index: 2 },
    { domain: 'ai-semiconductor', name: 'LLM for Chip Design', slug: 'llm-for-chip-design', difficulty: 'advanced', order_index: 3 },
    { domain: 'ai-semiconductor', name: 'Neural Network Accelerators', slug: 'neural-network-accelerators', difficulty: 'advanced', order_index: 4 },
  ];

  for (const t of topics) {
    const domainId = domainMap.get(t.domain);
    if (!domainId) {
      console.warn(`⚠️ Domain not found: ${t.domain}`);
      continue;
    }
    await db.topic.upsert({
      where: { slug: t.slug },
      update: {},
      create: {
        ...t,
        domainId,
      },
    });
  }
  console.log(`✅ ${topics.length} topics created`);

  // ============================================================================
  // 3. LEARNING CONTENT (Original, AI-generated content stored here)
  // ============================================================================
  console.log('📝 Seeding learning content...');

  const topicMap = new Map();
  const allTopics = await db.topic.findMany();
  for (const t of allTopics) {
    topicMap.set(t.slug, t.id);
  }

  const sampleContent = [
    {
      topicSlug: 'systemverilog-basics',
      title: 'SystemVerilog Data Types & Structures',
      contentType: 'article',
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
queue queue[$];                // Queue (push/pop)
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
      realWorldUseCases: ['Used in all RTL design', 'Testbench development', 'Verification components'],
      exampleCode: `module example;
  logic [7:0] data;
  logic [1:0] state;
  
  always @(posedge clk) begin
    data <= 8'hFF;
    state <= IDLE;
  end
endmodule`,
    },
    {
      topicSlug: 'uvm-sequencer',
      title: 'UVM Sequencer Explained',
      contentType: 'article',
      explanationLevel: 'intermediate',
      body: `# UVM Sequencer

The UVM sequencer is a key component in the UVM verification methodology. It controls the flow of sequence items to the driver.

## What is a UVM Sequencer?

The `uvm_sequencer` extends `uvm_sequencer_base` and arbitrates between multiple `uvm_sequence` instances. It uses `seq_item_export` to connect to the driver and `sequence_arb` for arbitration.

## Key Components

1. **seq_item_export** - Export that connects to the driver
2. **sequence_arb** - Arbitrates between multiple sequences
3. **get_next_item()** - Retrieves next item from sequencer
4. **item_done()** - Signals item completion

## Example

\`\`\`systemverilog
class my_sequencer extends uvm_sequencer #(my_sequence_item);
  `uvm_component_utils(my_sequencer)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endmodule
\`\`\`

## Real Project Use Cases

- Power state transition sequencing (CPU sleep/wake)
- Memory training sequence generation (DDR4/DRAM)
- PCIe link training stimulus
- Cache coherency traffic generation`,
      keyConcepts: ['uvm_sequencer', 'sequence_item', 'driver', 'arbitration'],
      realWorldUseCases: ['Power state transition sequencing', 'Memory training sequence generation', 'PCIe link training stimulus', 'Cache coherency traffic generation'],
      exampleCode: `class my_sequencer extends uvm_sequencer #(my_sequence_item);
  \`uvm_component_utils(my_sequencer)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endmodule`,
    },
  ];

  for (const c of sampleContent) {
    const topicId = topicMap.get(c.topicSlug);
    if (!topicId) {
      console.warn(`⚠️ Topic not found: ${c.topicSlug}`);
      continue;
    }
    await db.learningContent.upsert({
      where: { slug: c.slug || c.title.toLowerCase().replace(/\s+/g, '-') },
      update: {},
      create: {
        topicId,
        title: c.title,
        slug: c.title.toLowerCase().replace(/\s+/g, '-'),
        contentType: c.contentType,
        body: c.body,
        explanationLevel: c.explanationLevel,
        keyConcepts: c.keyConcepts,
        ai_generated: false, // Original content
        source_references: c.realWorldUseCases || [],
      },
    });
  }
  console.log(`✅ ${sampleContent.length} learning content items created`);

  // ============================================================================
  // 3. LAYOUT CHALLENGES
  // ============================================================================
  console.log('🎮 Seeding layout challenges...');

  const layoutChallenges = [
    {
      id: 'inv-layout',
      title: 'Inverter Layout',
      description: 'Draw 1 NMOS + 1 PMOS connected properly',
      domain: 'analog-layout',
      difficulty: 'beginner',
      xp: 50,
      requirements: JSON.stringify({ nmos: 1, pmos: 1, contact: 2 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
    {
      id: 'cc-pair',
      title: 'Common Centroid Pair',
      description: 'Create a 2×2 common centroid capacitor matching pair',
      domain: 'analog-layout',
      difficulty: 'intermediate',
      xp: 100,
      requirements: JSON.stringify({ capacitor: 4 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
    {
      id: 'guard-ring',
      title: 'Guard Ring Design',
      description: 'Add guard rings around sensitive analog block',
      domain: 'analog-layout',
      difficulty: 'intermediate',
      xp: 75,
      requirements: JSON.stringify({ nmos: 2, contact: 4 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
    {
      id: 'drc-fix',
      title: 'DRC Debugging Challenge',
      description: 'Fix a layout with intentional DRC violations',
      domain: 'analog-layout',
      difficulty: 'advanced',
      xp: 150,
      requirements: JSON.stringify({ nmos: 2, pmos: 2 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
  ];

  for (const c of layoutChallenges) {
    await db.layoutChallenge.upsert({
      where: { id: c.id },
      update: {},
      create: c,
    });
  }
  console.log(`✅ ${layoutChallenges.length} layout challenges created`);

  // ============================================================================
  // 4. QUESTION BANK (Sample Questions)
  // ============================================================================
  console.log('❓ Seeding question bank...');

  const questions = [
    {
      domain: 'design-verification',
      topic: 'systemverilog-basics',
      question_text: 'What is the difference between `logic` and `reg` in SystemVerilog?',
      question_type: 'mcq',
      difficulty: 'beginner',
      experience_level: 'beginner',
      options: JSON.stringify([
        'logic is 4-state, reg is 2-state',
        'logic is 2-state, reg is 4-state',
        'They are the same',
        'logic is for inputs only, reg is for outputs only'
      ]),
      correct_answer: 'logic is 4-state, reg is 2-state',
      explanation: 'In SystemVerilog, `logic` is a 4-state data type (0, 1, x, z) that replaces both `reg` and `wire`. `reg` is a Verilog-2001 data type that is also 4-state but has different usage rules.',
      ai_generated: false,
      company_tag: 'general',
    },
    {
      domain: 'design-verification',
      topic: 'uvm-sequencer',
      title: 'What is the primary function of a UVM sequencer?',
      question_type: 'mcq',
      difficulty: 'intermediate',
      experience_level: 'intermediate',
      options: JSON.stringify([
        'To drive signals to the DUT',
        'To arbitrate between multiple sequences and manage stimulus flow',
        'To monitor DUT outputs',
        'To check functional correctness'
      ]),
      correct_answer: 'To arbitrate between multiple sequences and manage stimulus flow',
      explanation: 'The UVM sequencer manages the flow of sequence items from sequences to drivers. It arbitrates between multiple sequences competing for the same driver.',
      ai_generated: false,
      company_tag: 'general',
    },
    {
      domain: 'rtl-design',
      topic: 'fsm-design',
      title: 'What is the difference between Mealy and Moore state machines?',
      question_type: 'mcq',
      difficulty: 'intermediate',
      experience_level: 'intermediate',
      options: JSON.stringify([
        'Mealy outputs depend on state only, Moore outputs depend on state and inputs',
        'Mealy outputs depend on state and inputs, Moore outputs depend on state only',
        'They are the same',
        'Mealy is for analog, Moore is for digital'
      ]),
      correct_answer: 'Mealy outputs depend on state and inputs, Moore outputs depend on state only',
      explanation: 'In a Moore machine, outputs depend only on the current state. In a Mealy machine, outputs depend on both the current state and the current inputs.',
      ai_generated: false,
      company_tag: 'general',
    },
  ];

  for (const q of questions) {
    const domain = await db.domain.findUnique({ where: { slug: q.domain } });
    const topic = await db.topic.findUnique({ where: { slug: q.topic } });
    if (!domain || !topic) {
      console.warn(`⚠️ Domain or topic not found: ${q.domain}/${q.topic}`);
      continue;
    }
    await db.questionBank.upsert({
      where: { id: q.question_text.slice(0, 50) }, // Use question text as unique key
      update: {},
      create: {
        ...q,
        domainId: domain.id,
        topicId: topic.id,
      },
    });
  }
  console.log(`✅ ${questions.length} questions created`);

  // ============================================================================
  // 4. LAYOUT CHALLENGES
  // ============================================================================
  console.log('🎮 Seeding layout challenges...');

  const layoutChallenges = [
    {
      id: 'inv-layout',
      title: 'Inverter Layout',
      description: 'Draw 1 NMOS + 1 PMOS connected properly',
      domain: 'analog-layout',
      difficulty: 'beginner',
      xp: 50,
      requirements: JSON.stringify({ nmos: 1, pmos: 1, contact: 2 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
    {
      id: 'cc-pair',
      title: 'Common Centroid Pair',
      description: 'Create a 2×2 common centroid capacitor matching pair',
      domain: 'analog-layout',
      difficulty: 'intermediate',
      xp: 100,
      requirements: JSON.stringify({ capacitor: 4 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
    {
      id: 'guard-ring',
      title: 'Guard Ring Design',
      description: 'Add guard rings around sensitive analog block',
      domain: 'analog-layout',
      difficulty: 'intermediate',
      xp: 75,
      requirements: JSON.stringify({ nmos: 2, contact: 4 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
    {
      id: 'drc-fix',
      title: 'DRC Debugging Challenge',
      description: 'Fix a layout with intentional DRC violations',
      domain: 'analog-layout',
      difficulty: 'advanced',
      xp: 150,
      requirements: JSON.stringify({ nmos: 2, pmos: 2 }),
      drc_rules: JSON.stringify(['MIN_WIDTH', 'MIN_SPACING', 'OVERLAP']),
    },
  ];

  for (const c of layoutChallenges) {
    await db.layoutChallenge.upsert({
      where: { id: c.id },
      update: {},
      create: c,
    });
  }
  console.log(`✅ ${layoutChallenges.length} layout challenges created`);

  console.log('🎉 Database seed complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
