export interface InterviewQuestionTemplate {
  question: string;
  type: 'mcq' | 'descriptive' | 'coding' | 'scenario' | 'debugging' | 'architecture';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  options?: string[];
  correct_answer?: string;
}

const BANK: Record<string, InterviewQuestionTemplate[]> = {
  'design-verification': [
    {
      question: 'What is a UVM sequencer?',
      type: 'mcq',
      difficulty: 'beginner',
      options: ['A driver for pins', 'A component that arbitrates and sends sequence items to the driver', 'A protocol monitor', 'A scoreboard comparator'],
      correct_answer: 'A component that arbitrates and sends sequence items to the driver',
    },
    {
      question: 'What is the purpose of assertions (SVA) in design verification?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'Assertions check design behavior against specifications at runtime, catching protocol and timing violations early in simulation and formal verification.',
    },
    {
      question: 'Explain the difference between covergroup coverage and functional coverage closure.',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'Covergroups define what to measure: coverpoints, crosses and bins. Coverage closure is the process of analyzing holes, writing new tests or constraints, and hitting 100% of meaningful bins.',
    },
    {
      question: 'What is the difference between a UVM agent in active and passive mode?',
      type: 'mcq',
      difficulty: 'intermediate',
      options: ['Active has a driver and sequencer; passive only has a monitor', 'Passive mode drives stimulus', 'Active mode only monitors', 'There is no difference'],
      correct_answer: 'Active has a driver and sequencer; passive only has a monitor',
    },
    {
      question: 'How does a UVM scoreboard verify data integrity?',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'A scoreboard receives transactions from monitors via analysis ports, stores expected results in a queue or reference model, and compares expected versus actual transactions, reporting mismatches.',
    },
    {
      question: 'What is factory override in UVM and why is it useful?',
      type: 'descriptive',
      difficulty: 'advanced',
      correct_answer: 'Factory overrides replace one component or object type with another at runtime using set_type_override or set_inst_override. This lets tests swap drivers, sequences or transactions without modifying the environment.',
    },
  ],
  'rtl-design': [
    {
      question: 'What is a clock domain crossing (CDC)?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'CDC is the transfer of signals between asynchronous clock domains. It requires synchronization such as two-flop synchronizers or async FIFOs to avoid metastability.',
    },
    {
      question: 'Which construct should be used for sequential logic in SystemVerilog?',
      type: 'mcq',
      difficulty: 'beginner',
      options: ['always_comb', 'always_ff', 'assign', 'initial'],
      correct_answer: 'always_ff',
    },
    {
      question: 'Write a short SystemVerilog code snippet for a 2-bit synchronous up-counter with enable.',
      type: 'coding',
      difficulty: 'beginner',
      correct_answer: 'always_ff @(posedge clk) if (rst) count <= 0; else if (en) count <= count + 1;',
    },
    {
      question: 'Explain setup and hold timing constraints in synchronous design.',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'Setup time is the minimum time data must be stable before the clock edge. Hold time is the minimum time data must remain stable after the clock edge. Violations cause metastability.',
    },
    {
      question: 'What is the difference between blocking and non-blocking assignments?',
      type: 'mcq',
      difficulty: 'beginner',
      options: ['Blocking (=) for combinational logic, non-blocking (<=) for sequential logic', 'Non-blocking for combinational, blocking for sequential', 'They are interchangeable', 'Only blocking is synthesizable'],
      correct_answer: 'Blocking (=) for combinational logic, non-blocking (<=) for sequential logic',
    },
  ],
  sta: [
    {
      question: 'What is a setup violation?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'A setup violation occurs when data arrives too late at the capture flop before the clock edge, meaning the data path delay exceeds the available clock period minus setup time.',
    },
    {
      question: 'What is clock uncertainty in static timing analysis?',
      type: 'mcq',
      difficulty: 'intermediate',
      options: ['Margin for jitter and skew applied on top of the ideal clock', 'The physical wire delay', 'The clock frequency', 'A constraint for hold only'],
      correct_answer: 'Margin for jitter and skew applied on top of the ideal clock',
    },
    {
      question: 'What is the difference between setup and hold checks?',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'Setup checks max delay against the clock period (data must arrive before the next clock edge). Hold checks min delay against the same clock edge (data must stay stable after the edge). Hold is checked at the same edge and is not frequency dependent.',
    },
    {
      question: 'What is On-Chip Variation (OCV) and how is it modeled?',
      type: 'descriptive',
      difficulty: 'advanced',
      correct_answer: 'OCV models delay variation across a die by applying derates (early/late factors) to launch and capture paths. AOCV and POCV refine this with depth-based and statistical variation.',
    },
  ],
  dft: [
    {
      question: 'What is the primary purpose of scan chains in DFT?',
      type: 'mcq',
      difficulty: 'beginner',
      options: ['To increase circuit speed', 'To provide observability and controllability of internal flip-flops', 'To reduce power consumption', 'To implement clock gating'],
      correct_answer: 'To provide observability and controllability of internal flip-flops',
    },
    {
      question: 'Explain the difference between stuck-at and transition fault models.',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'Stuck-at faults model nodes tied permanently to 0 or 1. Transition faults model slow-to-rise and slow-to-fall delay defects and require at-speed testing with two-pattern tests.',
    },
    {
      question: 'What is BIST?',
      type: 'mcq',
      difficulty: 'beginner',
      options: ['Built-In Self-Test — on-chip hardware that generates patterns and checks responses', 'Basic Instruction Set Test', 'Boundary Internal Scan Test', 'Block Input Signal Tester'],
      correct_answer: 'Built-In Self-Test — on-chip hardware that generates patterns and checks responses',
    },
    {
      question: 'What is the role of a test compression block in DFT?',
      type: 'descriptive',
      difficulty: 'advanced',
      correct_answer: 'Test compression uses an on-chip decompressor to expand a small number of scan input channels into many internal scan chains, and a compactor to reduce output data. This cuts test data volume and test time while keeping coverage.',
    },
  ],
  'physical-design': [
    {
      question: 'What is floorplanning in physical design?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'Floorplanning is the step that defines the die area, partitions logic into blocks, places macros and I/O pins, and plans power grids before placement and routing.',
    },
    {
      question: 'What is Clock Tree Synthesis (CTS)?',
      type: 'mcq',
      difficulty: 'intermediate',
      options: ['Building a balanced clock distribution network with buffers to minimize skew and insertion delay', 'A method for routing data buses', 'A technique to reduce leakage', 'Synthesis of the test clock'],
      correct_answer: 'Building a balanced clock distribution network with buffers to minimize skew and insertion delay',
    },
    {
      question: 'What is the difference between placement and routing?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'Placement assigns standard cells to legal die locations optimizing area, timing and congestion. Routing creates the physical metal connections between placed cells following design rules.',
    },
    {
      question: 'What is IR drop analysis?',
      type: 'descriptive',
      difficulty: 'advanced',
      correct_answer: 'IR drop analysis verifies that voltage drop across the power delivery network (V = I x R) stays within limits, both static (average current) and dynamic (switching current), to avoid timing failures.',
    },
  ],
  'analog-layout': [
    {
      question: 'What is common-centroid layout?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'Common-centroid is a matching technique that places devices in symmetric patterns around a shared center so that process and thermal gradients affect both devices equally.',
    },
    {
      question: 'Why are guard rings used in analog layout?',
      type: 'mcq',
      difficulty: 'intermediate',
      options: ['To provide a low-impedance substrate/well tie and isolate sensitive devices from noise and latch-up', 'To increase routing density', 'To reduce die area', 'To speed up digital clocks'],
      correct_answer: 'To provide a low-impedance substrate/well tie and isolate sensitive devices from noise and latch-up',
    },
    {
      question: 'What is the difference between DRC and LVS?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'DRC checks that the layout obeys foundry geometric rules (width, spacing, enclosure). LVS verifies that the layout netlist matches the schematic netlist including device sizing and connectivity.',
    },
    {
      question: 'Explain why dummy devices are added around matched analog structures.',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'Dummy devices ensure the boundary devices of an array see the same etching and oxide environments as interior devices, improving matching uniformity.',
    },
  ],
  fpga: [
    {
      question: 'What is an FPGA?',
      type: 'mcq',
      difficulty: 'beginner',
      options: ['Field Programmable Gate Array', 'Fixed Programming Gate Array', 'Flexible Programmable Gate', 'Fast Processing Gate Array'],
      correct_answer: 'Field Programmable Gate Array',
    },
    {
      question: 'What are the main building blocks of an FPGA?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'CLBs (logic slices with LUTs and flip-flops), programmable routing, block RAMs, DSP slices, clock management tiles, and I/O blocks.',
    },
    {
      question: 'What is timing closure on an FPGA and how do you achieve it?',
      type: 'descriptive',
      difficulty: 'intermediate',
      correct_answer: 'Timing closure is meeting all timing constraints. It is achieved with proper clock constraints, pipelining, retiming, placement/routing effort, and resolving critical paths reported by static timing analysis.',
    },
  ],
  'ai-semiconductor': [
    {
      question: 'How is machine learning used in EDA?',
      type: 'descriptive',
      difficulty: 'beginner',
      correct_answer: 'ML is used for placement and routing optimization, timing prediction, congestion estimation, test pattern optimization, design rule checking acceleration and lithography hotspot detection.',
    },
    {
      question: 'What is an LLM-based verification assistant?',
      type: 'mcq',
      difficulty: 'intermediate',
      options: ['A model that helps generate testbenches, assertions, coverage plans and debug summaries from specifications', 'A replacement for simulators', 'A synthesis tool', 'A physical layout editor'],
      correct_answer: 'A model that helps generate testbenches, assertions, coverage plans and debug summaries from specifications',
    },
    {
      question: 'What are the key risks of using AI in chip design flows?',
      type: 'descriptive',
      difficulty: 'advanced',
      correct_answer: 'Hallucinated or unverifiable outputs, data confidentiality of proprietary designs, model drift, lack of explainability, and the need to keep human sign-off and formal verification in the loop.',
    },
  ],
};

const GENERAL: InterviewQuestionTemplate[] = [
  {
    question: 'Explain the difference between a latch and a flip-flop.',
    type: 'descriptive',
    difficulty: 'beginner',
    correct_answer: 'A latch is level-sensitive and transparent while enabled. A flip-flop is edge-triggered and captures data only on a clock edge, which makes synchronous timing analysis predictable.',
  },
  {
    question: 'What is metastability and how is it mitigated?',
    type: 'descriptive',
    difficulty: 'intermediate',
    correct_answer: 'Metastability is an unstable state when a flop samples changing data near the clock edge. It is mitigated with multi-flop synchronizers, async FIFOs, and proper timing constraints.',
  },
  {
    question: 'Which of these is a 4-state data type in SystemVerilog?',
    type: 'mcq',
    difficulty: 'beginner',
    options: ['bit', 'logic', 'int', 'byte'],
    correct_answer: 'logic',
  },
  {
    question: 'Describe how you would debug a failing randomized test in a verification environment.',
    type: 'scenario',
    difficulty: 'intermediate',
    correct_answer: 'Reproduce with the saved seed, check the transaction log and waveform, isolate the first mismatching transaction in the scoreboard, add assertions around the failing interface, and minimize the stimulus with constraints.',
  },
  {
    question: 'What is the purpose of a scoreboard?',
    type: 'mcq',
    difficulty: 'beginner',
    options: ['Compare expected and actual output transactions', 'Drive stimulus to the DUT', 'Generate clocks', 'Compile the RTL'],
    correct_answer: 'Compare expected and actual output transactions',
  },
  {
    question: 'How do you approach timing closure on a congested block?',
    type: 'descriptive',
    difficulty: 'advanced',
    correct_answer: 'Analyze critical paths and congestion hotspots, adjust floorplan and macro placement, refine clock constraints, upsize or swap cells, add pipeline stages, and iterate placement/routing settings.',
  },
];

export function generateInterviewQuestions(
  domain: string,
  count: number,
  interviewType = 'mixed'
): InterviewQuestionTemplate[] {
  const domainBank = BANK[domain] || GENERAL;
  let preferred = domainBank;
  if (interviewType === 'mcq') {
    preferred = domainBank.filter((q) => q.type === 'mcq');
  } else if (interviewType === 'descriptive' || interviewType === 'voice') {
    preferred = domainBank.filter((q) => q.type !== 'mcq');
  }
  if (preferred.length === 0) preferred = domainBank;

  const combined: InterviewQuestionTemplate[] = [...preferred];
  for (const q of [...domainBank, ...GENERAL]) {
    if (!combined.some((c) => c.question === q.question)) combined.push(q);
  }
  if (interviewType === 'mcq') {
    const mcqOnly = combined.filter((q) => q.type === 'mcq');
    if (mcqOnly.length >= Math.min(count, mcqOnly.length)) {
      combined.splice(0, combined.length, ...mcqOnly, ...combined.filter((q) => q.type !== 'mcq'));
    }
  }

  const n = Math.max(1, Math.min(Number(count) || 5, 30));
  const result: InterviewQuestionTemplate[] = [];
  for (let i = 0; i < n; i++) {
    result.push(combined[i % combined.length]);
  }
  return result;
}
