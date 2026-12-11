/**
 * SiliconVerse AI — Design Verification (DV) Domain Data
 * Company-specific roles, skills, and roadmaps based on industry reality
 * Sources: NVIDIA, Qualcomm, AMD, Intel, Apple, Broadcom, MediaTek job descriptions
 */

// ============================================================================
// COMPANY-SPECIFIC DV PROFILES
// ============================================================================

export const COMPANY_DV_PROFILES = {
  nvidia: {
    name: 'NVIDIA',
    focus: 'GPU Architecture, AI Accelerators, NVLink, Cache Coherency',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'GPU Architecture',
      'Parallelism & CUDA concepts',
      'Cache Coherency',
      'NVLink',
      'Performance Verification',
      'AI Accelerator Verification',
      'Python Automation',
    ],
    trickyTopics: [
      'GPU memory hierarchy verification',
      'Parallel throughput verification',
      'Cache coherency across many cores',
      'Power management in GPUs',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Performance Verification', 'Python', 'Architecture'],
  },
  qualcomm: {
    name: 'Qualcomm',
    focus: 'Mobile SoC, Modem, DSP, Low Power Verification',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'Mobile SoC Verification',
      'Modem/DSP Verification',
      'Low Power Verification (UPF)',
      'Python Automation',
      'Emulation',
    ],
    trickyTopics: [
      'Low power verification (UPF)',
      'Modem/DSP interface verification',
      'Cost-sensitive SoC constraints',
      'Quick turnaround verification',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Low Power', 'Python', 'Linux/Scripting'],
  },
  intel: {
    name: 'Intel',
    focus: 'CPU Design, Pre-silicon/Post-silicon, Formal Methods',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'CPU Architecture Verification',
      'Formal Verification (JasperGold)',
      'Pre-silicon/Post-silicon',
      'Python Automation',
    ],
    trickyTopics: [
      'CPU pipeline verification',
      'Formal property checking',
      'Pre-silicon vs post-silicon correlation',
      'Performance verification',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Formal', 'Python', 'Architecture'],
  },
  amd: {
    name: 'AMD',
    focus: 'High-Performance CPU/GPU, Architecture Verification',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'High-Performance CPU/GPU Verification',
      'Architecture Verification',
      'Python Automation',
    ],
    trickyTopics: [
      'High-performance CPU verification',
      'Architecture verification',
      'Performance modeling',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Architecture', 'Python'],
  },
  apple: {
    name: 'Apple Silicon',
    focus: 'Custom CPU/GPU, ARM, Memory Subsystem',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'Custom CPU/GPU Verification',
      'ARM Architecture',
      'Memory Subsystem Verification',
      'Python Automation',
    ],
    trickyTopics: [
      'Custom CPU verification',
      'ARM architecture verification',
      'Memory subsystem verification',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Architecture', 'Python'],
  },
  broadcom: {
    name: 'Broadcom',
    focus: 'Networking Chips, SerDes, PCIe',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'Networking Chip Verification',
      'SerDes Verification',
      'PCIe Verification',
      'Python Automation',
    ],
    trickyTopics: [
      'SerDes verification',
      'PCIe link training',
      'Networking protocol verification',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'PCIe', 'Python'],
  },
  synopsys: {
    name: 'Synopsys',
    focus: 'EDA Tools, UVM, Verification Methodology',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'EDA Tools (VCS, Verdi)',
      'Verification Methodology',
      'Python Automation',
    ],
    trickyTopics: [
      'UVM methodology',
      'EDA tool integration',
      'Verification methodology',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Python', 'EDA Tools'],
  },
  cadence: {
    name: 'Cadence',
    focus: 'Digital/Analog Implementation, Signoff',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'Digital/Analog Implementation',
      'Signoff Verification',
      'Python Automation',
    ],
    trickyTopics: [
      'Signoff verification',
      'Digital/analog mixed-signal',
      'EDA tool flow',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Python', 'Implementation'],
  },
  mediatek: {
    name: 'MediaTek',
    focus: 'Cost-Sensitive SoC, Quick Turnaround',
    keySkills: [
      'SystemVerilog/UVM Expert',
      'Cost-Sensitive SoC Verification',
      'Quick Turnaround Verification',
      'Python Automation',
    ],
    trickyTopics: [
      'Cost-sensitive SoC verification',
      'Quick turnaround verification',
      'Multi-domain SoC',
    ],
    interviewFocus: ['UVM', 'SystemVerilog', 'Python', 'Linux/Scripting'],
  },
};

// ============================================================================
// DV ROADMAP TRACKS
// ============================================================================

export const DV_ROADMAPS = {
  beginner: {
    title: 'Beginner DV Engineer Roadmap',
    description: 'Start from fundamentals, build up to UVM',
    modules: [
      { name: 'Digital Design Fundamentals', topics: ['Combinational Logic', 'Sequential Logic', 'FSM Design'], weeks: 3 },
      { name: 'Verilog/SystemVerilog', slug: 'rtl-design', topics: ['Verilog Basics', 'SystemVerilog Basics', 'OOP Concepts'], weeks: 4 },
      { name: 'Assertions (SVA)', slug: 'design-verification', topics: ['SVA Basics', 'Immediate/Concurrent Assertions'], weeks: 2 },
      { domain: 'design-verification', name: 'Coverage', slug: 'coverage', difficulty: 'intermediate', order_index: 5 },
      { domain: 'design-verification', name: 'UVM Phases', slug: 'uvm-phases', difficulty: 'intermediate', order_index: 6 },
      { domain: 'design-verification', name: 'UVM Sequencer', slug: 'uvm-sequencer', difficulty: 'intermediate', order_index: 7 },
      { domain: 'design-verification', name: 'UVM Driver', slug: 'uvm-driver', difficulty: 'intermediate', order_index: 8 },
      { domain: 'design-verification', name: 'UVM Monitor', slug: 'uvm-monitor', difficulty: 'intermediate', order_index: 9 },
      { domain: 'design-verification', name: 'UVM Scoreboard', slug: 'uvm-scoreboard', difficulty: 'intermediate', order_index: 10 },
      { domain: 'design-verification', name: 'Sequences & Virtual Sequences', slug: 'sequences-virtual-sequences', difficulty: 'advanced', order_index: 11 },
      { domain: 'design-verification', name: 'Register Models (RAL)', slug: 'register-models-ral', difficulty: 'advanced', order_index: 12 },
    ],
    totalWeeks: 14,
  },
  intermediate: {
    title: 'Intermediate DV Engineer',
    description: 'Advanced UVM, Formal, Emulation',
    modules: [
      { domain: 'design-verification', name: 'Formal Verification', slug: 'formal-verification', difficulty: 'advanced', order_index: 1 },
      { domain: 'emulation', name: 'Emulation & Prototyping', slug: 'emulation', difficulty: 'intermediate', order_index: 2 },
      { domain: 'lowpower', name: 'Low Power Verification', slug: 'lowpower', difficulty: 'intermediate', order_index: 3 },
      { domain: 'python', name: 'Python Automation', slug: 'python', difficulty: 'intermediate', order_index: 4 },
    ],
    totalWeeks: 12,
  },
  senior: {
    title': 'Senior DV Engineer',
    description: 'CPU Verification, Architecture, Performance',
    modules: [
      { domain: 'architecture', name: 'Computer Architecture', slug: 'architecture', difficulty: 'advanced', order_index: 1 },
      { domain: 'architecture', name: 'CPU Architecture', slug: 'cpu-architecture', difficulty: 'advanced', order_index: 2 },
      { domain: 'architecture', name: 'Cache Coherency', slug: 'cache-coherency', difficulty: 'advanced', order_index: 3 },
      { domain: 'ai-semiconductor', name: 'AI-Driven Verification', slug: 'ai-driven-verification', difficulty: 'advanced', order_index: 4 },
      { domain: 'performance', name: 'Performance Verification', slug: 'performance-verification', difficulty: 'advanced', order_index: 5 },
    ],
    totalWeeks: 16,
  },
};

// ============================================================================
// INTERVIEW PREP DATA
// ============================================================================

export const DV_INTERVIEW_TOPICS = {
  beginner: [
    'What is UVM and why do we need it?',
    'Difference between SystemVerilog and Verilog',
    'What is a UVM sequencer?',
    'What is functional coverage vs code coverage?',
    'Explain UVM phases',
  ],
  intermediate: [
    'Explain UVM RAL (Register Abstraction Layer)',
    'Difference between frontdoor and backdoor access in UVM RAL',
    'How does UVM factory work?',
    'Explain UVM phases in detail',
    'What is a UVM sequence? How does it work?',
  ],
  advanced: [
    'Explain UVM factory override mechanisms',
    'How do you implement scoreboard for complex protocol?',
    'Explain UVM register model backdoor access',
    'How do you handle reset in UVM testbench?',
    'Explain scoreboard scoreboarding for out-of-order transactions',
  ],
};

export const DV_TRICK_QUESTIONS = [
  {
    question: 'What happens if you forget to call `uvm_config_db#(virtual interface)::get()` in a UVM component?',
    answer: 'The virtual interface handle will be null, causing a null pointer dereference when accessed. This is a common bug in UVM testbenches.',
    domain: 'design-verification',
    difficulty: 'intermediate',
  },
  {
    question: 'What is the difference between `uvm_sequence_item` and `uvm_sequence`?',
    answer: 'uvm_sequence_item is the data object (transaction), uvm_sequence is the generator that creates and sends items to the driver via sequencer.',
    domain: 'design-verification',
    difficulty: 'beginner',
  },
  {
    question: 'Can you have multiple drivers connected to one sequencer?',
    answer: 'Yes, but you need to handle arbitration carefully. Typically one sequencer drives one driver, but multiple sequences can share a sequencer.',
    domain: 'design-verification',
    difficulty: 'intermediate',
  },
];

// ============================================================================
// HANDS-ON PROJECTS
// ============================================================================

export const DV_PROJECTS = [
  {
    id: 'uart-tx',
    title: 'UART Transmitter',
    description: 'Implement a UART transmitter with SystemVerilog and verify with UVM',
    difficulty: 'beginner',
    duration: '2-3 days',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench',
      'Assertions (SVA)',
      'Coverage Model',
      'Test Report',
    ],
    prerequisites: ['Verilog Basics', 'SystemVerilog Basics', 'UVM Basics'],
  },
  {
    id: 'axi-interconnect',
    title: 'AXI-Lite Interconnect',
    description: 'Design an AXI-Lite interconnect with multiple masters and slaves',
    difficulty: 'intermediate',
    duration: '1-2 weeks',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench with sequences',
      'Functional Coverage',
      'Assertions',
      'Formal Properties (optional)',
    ],
    prerequisites: ['RTL Design', 'UVM Intermediate', 'AXI Protocol'],
  },
  {
    id: 'risc-v-cpu',
    title: 'RISC-V CPU Core',
    description: 'Design and verify a simple RISC-V CPU core',
    difficulty: 'advanced',
    duration: '3-4 weeks',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench',
      'Instruction Testbench',
      'Performance Verification',
      'Coverage Closure',
    ],
    prerequisites: ['RTL Design Advanced', 'UVM Expert', 'Computer Architecture'],
  },
  {
    id: 'pcie-link',
    title: 'PCIe Link Training',
    description: 'Design and verify PCIe link training sequence',
    difficulty: 'advanced',
    duration: '3-4 weeks',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench with complex sequences',
      'Performance Verification',
      'Protocol Checking',
      'Coverage Closure',
    ],
    prerequisites: ['RTL Design Advanced', 'UVM Expert', 'PCIe Protocol'],
  },
];

export const DV_INTERVIEW_PREP = {
  beginner: {
    questions: [
      'What is UVM and why do we need it?',
      'Difference between SystemVerilog and Verilog',
      'What is a UVM sequencer?',
      'What is functional coverage vs code coverage?',
      'Explain UVM phases',
    ],
    topics: ['SystemVerilog Basics', 'UVM Basics', 'Assertions Basics'],
  },
  intermediate: {
    questions: [
      'Explain UVM RAL (Register Abstraction Layer)',
      'Difference between frontdoor and backdoor access in UVM RAL',
      'How does UVM factory work?',
      'Explain UVM phases in detail',
      'What is a UVM sequence? How does it work?',
    ],
    topics: ['UVM RAL', 'UVM Factory', 'UVM Phases', 'UVM Sequences', 'Assertions'],
  },
  advanced: [
    'Explain UVM factory override mechanisms',
    'How do you implement scoreboard for complex protocol?',
    'Explain UVM register model backdoor access',
    'How do you handle reset in UVM testbench?',
    'Explain scoreboard scoreboarding for out-of-order transactions',
    'Explain UVM factory override mechanisms',
  ],
  topics: ['UVM Advanced', 'Formal Verification', 'Performance Verification', 'Coverage Closure'],
};

export const DV_TRICK_QUESTIONS = [
  {
    question: 'What happens if you forget to call `uvm_config_db#(virtual interface)::get()` in a UVM component?',
    answer: 'The virtual interface handle will be null, causing a null pointer dereference when accessed. This is a common bug in UVM testbenches.',
    domain: 'design-verification',
    difficulty: 'intermediate',
  },
  {
    question: 'What is the difference between `uvm_sequence_item` and `uvm_sequence`?',
    answer: 'uvm_sequence_item is the data object (transaction), uvm_sequence is the generator that creates and sends items to the driver via sequencer.',
    domain: 'design-verification',
    difficulty: 'beginner',
  },
  {
    question: 'Can you have multiple drivers connected to one sequencer?',
    answer: 'Yes, but you need to handle arbitration carefully. Typically one sequencer drives one driver, but multiple sequences can share a sequencer.',
    domain: 'design-verification',
    difficulty: 'intermediate',
  },
  {
    question: 'What is the difference between `get_next_item()` and `get()` in UVM driver?',
    answer: 'get_next_item() retrieves the next item without removing it from the queue; get() retrieves and removes. Most UVM drivers use get_next_item() followed by item_done().',
    domain: 'design-verification',
    difficulty: 'intermediate',
  },
  {
    question: 'Can you have multiple drivers connected to one sequencer?',
    answer: 'Yes, but you need to handle arbitration carefully. Typically one sequencer drives one driver, but multiple sequences can share a sequencer.',
    domain: 'design-verification',
    difficulty: 'intermediate',
  },
  {
    question: 'What is the difference between `uvm_sequence_item` and `uvm_sequence`?',
    answer: 'uvm_sequence_item is the data object (transaction), uvm_sequence is the generator that creates and sends items to the driver via sequencer.',
    domain: 'design-verification',
    difficulty: 'beginner',
  },
];

export const DV_PROJECT_LIST = [
  {
    id: 'uart-tx',
    title: 'UART Transmitter',
    description: 'Implement a UART transmitter with SystemVerilog and verify with UVM',
    difficulty: 'beginner',
    duration: '2-3 days',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench',
      'Assertions (SVA)',
      'Coverage Model',
      'Test Report',
    ],
    prerequisites: ['Verilog Basics', 'SystemVerilog Basics', 'UVM Basics'],
  },
  {
    id: 'axi-interconnect',
    title: 'AXI-Lite Interconnect',
    description: 'Design an AXI-Lite interconnect with multiple masters and slaves',
    difficulty: 'intermediate',
    duration: '1-2 weeks',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench with sequences',
      'Functional Coverage',
      'Assertions',
      'Formal Properties (optional)',
    ],
    prerequisites: ['RTL Design', 'UVM Intermediate', 'AXI Protocol'],
  },
  {
    id: 'risc-v-cpu',
    title: 'RISC-V CPU Core',
    description: 'Design and verify a simple RISC-V CPU core',
    difficulty: 'advanced',
    duration: '3-4 weeks',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench',
      'Instruction Testbench',
      'Performance Verification',
      'Coverage Closure',
    ],
    prerequisites: ['RTL Design Advanced', 'UVM Expert', 'Computer Architecture'],
  },
  {
    id: 'pcie-link',
    title: 'PCIe Link Training',
    description: 'Design and verify PCIe link training sequence',
    difficulty: 'advanced',
    duration: '3-4 weeks',
    deliverables: [
      'RTL Design (SystemVerilog)',
      'UVM Testbench with complex sequences',
      'Performance Verification',
      'Protocol Checking',
      'Coverage Closure',
    ],
    prerequisites: ['RTL Design Advanced', 'UVM Expert', 'PCIe Protocol'],
  },
];

// ============================================================================
// COMPANY COMPARISON TABLE
// ============================================================================

export const COMPANY_COMPARISON = {
  columns: ['Area', 'NVIDIA', 'Intel', 'AMD', 'Qualcomm', 'Apple', 'Broadcom', 'MediaTek'],
  rows: [
    ['Primary Focus', 'GPU, AI Accelerators', 'CPU Design', 'High-Performance CPU/GPU', 'Mobile SoC, Modem', 'Custom CPU/GPU', 'Networking Chips', 'Cost-Sensitive SoC'],
    ['Key Skills', 'GPU Architecture, NVLink, Cache Coherency', 'CPU Architecture, Formal', 'High-Performance CPU/GPU', 'Mobile SoC, Modem, Low Power', 'Custom CPU/GPU, ARM', 'SerDes, PCIe, Networking', 'Cost-Sensitive SoC, Quick Turnaround'],
    ['UVM Expertise', 'Very High', 'Very High', 'Very High', 'Very High', 'Very High', 'High', 'High'],
    ['Python', 'High', 'High', 'High', 'High', 'High', 'High', 'High'],
    ['Performance Analysis', 'Very High', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium'],
    ['Emulation', 'High', 'High', 'High', 'High', 'Medium', 'Medium', 'Medium'],
  ],
};

export default {
  COMPANY_DV_PROFILES,
  DV_ROADMAPS,
  DV_INTERVIEW_TOPICS,
  DV_TRICK_QUESTIONS,
  DV_PROJECTS,
  COMPANY_COMPARISON,
  VERILOG_EXAMPLES: [],
  UVM_EXAMPLES: [],
};
