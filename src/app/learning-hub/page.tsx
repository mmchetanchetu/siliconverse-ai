'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search, BookOpen, Code, GraduationCap, Play, ChevronRight, CheckCircle } from 'lucide-react';

interface Domain {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
  topicCount: number;
  progress: number;
}

interface Topic {
  id: string;
  name: string;
  slug: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  completed: boolean;
  score?: number;
}

interface ContentItem {
  id: string;
  title: string;
  contentType: 'article' | 'tutorial' | 'diagram' | 'code_example' | 'video';
  explanationLevel: 'beginner' | 'intermediate' | 'industry';
  keyConcepts: string[];
}

const DOMAINS: Domain[] = [
  {
    id: 'design-verification',
    name: 'Design Verification',
    slug: 'design-verification',
    color: '#38bdf8',
    icon: '🔍',
    topicCount: 14,
    progress: 45,
  },
  {
    id: 'rtl-design',
    name: 'RTL Design',
    slug: 'rtl-design',
    color: '#0ea5e9',
    icon: '⚡',
    topicCount: 7,
    progress: 30,
  },
  {
    id: 'physical-design',
    name: 'Physical Design',
    slug: 'physical-design',
    color: '#4ade80',
    icon: '📐',
    topicCount: 7,
    progress: 15,
  },
  {
    id: 'analog-layout',
    name: 'Analog Layout',
    slug: 'analog-layout',
    color: '#38bdf8',
    icon: '🔌',
    topicCount: 6,
    progress: 10,
  },
  {
    id: 'analog-design',
    name: 'Analog Design',
    slug: 'analog-design',
    color: '#38bdf8',
    icon: '📊',
    topicCount: 6,
    progress: 5,
  },
  {
    id: 'digital-design',
    name: 'Digital Design',
    slug: 'digital-design',
    color: '#0ea5e9',
    icon: '🔢',
    topicCount: 4,
    progress: 25,
  },
  {
    id: 'sta',
    name: 'STA',
    slug: 'sta',
    color: '#0ea5e9',
    icon: '⏱️',
    topicCount: 5,
    progress: 35,
  },
  {
    id: 'dft',
    name: 'DFT',
    slug: 'dft',
    color: '#4ade80',
    icon: '🧪',
    topicCount: 4,
    progress: 10,
  },
  {
    id: 'fpga',
    name: 'FPGA',
    slug: 'fpga',
    color: '#38bdf8',
    icon: '🔧',
    topicCount: 4,
    progress: 15,
  },
  {
    id: 'embedded',
    name: 'Embedded Systems',
    slug: 'embedded',
    color: '#4ade80',
    icon: '💻',
    topicCount: 4,
    progress: 5,
  },
  {
    id: 'architecture',
    name: 'Computer Architecture',
    slug: 'architecture',
    color: '#0ea5e9',
    icon: '🏗️',
    topicCount: 4,
    progress: 0,
  },
  {
    id: 'soc',
    name: 'SoC Design',
    slug: 'soc',
    color: '#38bdf8',
    icon: '🔗',
    topicCount: 3,
    progress: 0,
  },
  {
    id: 'lowpower',
    name: 'Low Power Verification',
    slug: 'lowpower',
    color: '#4ade80',
    icon: '🔋',
    topicCount: 4,
    progress: 0,
  },
  {
    id: 'emulation',
    name: 'Emulation & Prototyping',
    slug: 'emulation',
    color: '#0ea5e9',
    icon: '🖥️',
    topicCount: 3,
    progress: 0,
  },
  {
    id: 'linux',
    name: 'Linux & Scripting for VLSI',
    slug: 'linux',
    color: '#4ade80',
    icon: '🐧',
    topicCount: 5,
    progress: 0,
  },
  {
    id: 'python',
    name: 'Python Automation for VLSI',
    slug: 'python',
    color: '#38bdf8',
    icon: '🐍',
    topicCount: 3,
    progress: 0,
  },
  {
    id: 'ai-semiconductor',
    name: 'AI for Semiconductor Engineering',
    slug: 'ai-semiconductor',
    color: '#4ade80',
    icon: '🤖',
    topicCount: 4,
    progress: 0,
  },
];

const TOPICS: Record<string, Topic[]> = {
  'design-verification': [
    { id: '1', name: 'SystemVerilog Basics', slug: 'systemverilog-basics', difficulty: 'beginner', completed: true, score: 85 },
    { id: '2', name: 'OOP Concepts', slug: 'oop-concepts', difficulty: 'beginner', completed: true, score: 90 },
    { id: '3', name: 'Constraints', slug: 'constraints', difficulty: 'intermediate', completed: true, score: 75 },
    { id: '4', name: 'Assertions (SVA)', slug: 'assertions-sva', difficulty: 'intermediate', completed: false },
    { id: '5', name: 'Coverage', slug: 'coverage', difficulty: 'intermediate', completed: false },
    { id: '6', name: 'UVM Phases', slug: 'uvm-phases', difficulty: 'intermediate', completed: false },
    { id: '7', name: 'UVM Sequencer', slug: 'uvm-sequencer', difficulty: 'intermediate', completed: false },
    { id: '8', name: 'UVM Driver', slug: 'uvm-driver', difficulty: 'intermediate', completed: false },
    { id: '9', name: 'UVM Monitor', slug: 'uvm-monitor', difficulty: 'intermediate', completed: false },
    { id: '10', name: 'UVM Scoreboard', slug: 'uvm-scoreboard', difficulty: 'intermediate', completed: false },
    { id: '11', name: 'Sequences & Virtual Sequences', slug: 'sequences-virtual-sequences', difficulty: 'advanced', completed: false },
    { id: '12', name: 'Register Models (RAL)', slug: 'register-models-ral', difficulty: 'advanced', completed: false },
    { id: '13', name: 'Formal Verification', slug: 'formal-verification', difficulty: 'advanced', completed: false },
    { id: '14', name: 'Emulation', slug: 'emulation', difficulty: 'advanced', completed: false },
  ],
};

const SAMPLE_CONTENT = {
  'systemverilog-basics': {
    title: 'SystemVerilog Basics',
    type: 'article',
    level: 'beginner',
    body: `# SystemVerilog Data Types & Structures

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
    examples: [`module example;
  logic [7:0] data;
  logic [1:0] state;

  always @(posedge clk) begin
    data <= 8'hFF;
    state <= IDLE;
  end
endmodule`],
    diagrams: [],
    keyConcepts: ['logic', 'data types', 'enum', 'struct', 'array'],
  },
};

const EXTRA_TOPICS: Record<string, Array<{ name: string; difficulty: Topic['difficulty'] }>> = {
  'rtl-design': [
    { name: 'Verilog Fundamentals', difficulty: 'beginner' },
    { name: 'FSM Design', difficulty: 'beginner' },
    { name: 'Clock Domain Crossing', difficulty: 'intermediate' },
    { name: 'Pipelining & Retiming', difficulty: 'intermediate' },
    { name: 'Low Power RTL', difficulty: 'advanced' },
    { name: 'Synthesis & Constraints', difficulty: 'intermediate' },
  ],
  'physical-design': [
    { name: 'Floorplanning', difficulty: 'beginner' },
    { name: 'Placement', difficulty: 'beginner' },
    { name: 'Clock Tree Synthesis (CTS)', difficulty: 'intermediate' },
    { name: 'Routing', difficulty: 'intermediate' },
    { name: 'STA Signoff', difficulty: 'advanced' },
  ],
  'analog-layout': [
    { name: 'Matching Techniques', difficulty: 'beginner' },
    { name: 'Common Centroid', difficulty: 'intermediate' },
    { name: 'Guard Rings', difficulty: 'intermediate' },
    { name: 'DRC & LVS', difficulty: 'intermediate' },
    { name: 'Parasitic Extraction', difficulty: 'advanced' },
  ],
  'analog-design': [
    { name: 'MOSFET Basics', difficulty: 'beginner' },
    { name: 'Current Mirrors', difficulty: 'beginner' },
    { name: 'Amplifier Topologies', difficulty: 'intermediate' },
    { name: 'Bandgap References', difficulty: 'advanced' },
  ],
  'digital-design': [
    { name: 'Boolean Logic', difficulty: 'beginner' },
    { name: 'Combinational Circuits', difficulty: 'beginner' },
    { name: 'Sequential Circuits', difficulty: 'beginner' },
    { name: 'Counters & Shift Registers', difficulty: 'intermediate' },
  ],
  sta: [
    { name: 'Setup/Hold Timing', difficulty: 'beginner' },
    { name: 'Clock Uncertainty & Skew', difficulty: 'intermediate' },
    { name: 'OCV & Derating', difficulty: 'advanced' },
    { name: 'ECO Basics', difficulty: 'intermediate' },
  ],
  dft: [
    { name: 'Scan Chains', difficulty: 'beginner' },
    { name: 'ATPG', difficulty: 'intermediate' },
    { name: 'BIST', difficulty: 'intermediate' },
    { name: 'Boundary Scan (JTAG)', difficulty: 'intermediate' },
  ],
  fpga: [
    { name: 'FPGA Architecture', difficulty: 'beginner' },
    { name: 'Synthesis Flow', difficulty: 'beginner' },
    { name: 'Timing Closure', difficulty: 'intermediate' },
    { name: 'IP Cores & Interfaces', difficulty: 'intermediate' },
  ],
  embedded: [
    { name: 'ARM Cortex-M', difficulty: 'beginner' },
    { name: 'RTOS Basics', difficulty: 'intermediate' },
    { name: 'Bare-Metal Programming', difficulty: 'beginner' },
    { name: 'Peripherals & Interrupts', difficulty: 'intermediate' },
  ],
  architecture: [
    { name: 'Pipelining', difficulty: 'beginner' },
    { name: 'Memory Hierarchy', difficulty: 'intermediate' },
    { name: 'Cache Coherency', difficulty: 'advanced' },
    { name: 'Branch Prediction', difficulty: 'advanced' },
  ],
  soc: [
    { name: 'Interconnect Protocols', difficulty: 'intermediate' },
    { name: 'Power Management', difficulty: 'intermediate' },
    { name: 'SoC Integration', difficulty: 'advanced' },
  ],
  lowpower: [
    { name: 'UPF Basics', difficulty: 'beginner' },
    { name: 'Power Domains', difficulty: 'intermediate' },
    { name: 'Isolation & Retention', difficulty: 'intermediate' },
    { name: 'Power-Aware Verification', difficulty: 'advanced' },
  ],
  emulation: [
    { name: 'Emulator Architecture', difficulty: 'beginner' },
    { name: 'FPGA Prototyping', difficulty: 'intermediate' },
    { name: 'Debug Visibility', difficulty: 'intermediate' },
  ],
  linux: [
    { name: 'Bash Scripting', difficulty: 'beginner' },
    { name: 'Tcl for EDA', difficulty: 'beginner' },
    { name: 'Perl Basics', difficulty: 'beginner' },
    { name: 'Makefiles & Build Systems', difficulty: 'intermediate' },
    { name: 'Regression Flows', difficulty: 'intermediate' },
  ],
  python: [
    { name: 'Python Basics', difficulty: 'beginner' },
    { name: 'Regression Automation', difficulty: 'intermediate' },
    { name: 'Data Analysis', difficulty: 'intermediate' },
  ],
  'ai-semiconductor': [
    { name: 'ML for EDA', difficulty: 'beginner' },
    { name: 'AI-Driven Verification', difficulty: 'intermediate' },
    { name: 'LLM for Chip Design', difficulty: 'intermediate' },
    { name: 'ML Hardware Accelerators', difficulty: 'advanced' },
  ],
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getTopicsForDomain(domainSlug: string): Topic[] {
  if (TOPICS[domainSlug]?.length) return TOPICS[domainSlug];
  return (EXTRA_TOPICS[domainSlug] || []).map((t, i) => ({
    id: `${domainSlug}-${i + 1}`,
    name: t.name,
    slug: slugify(t.name),
    difficulty: t.difficulty,
    completed: false,
  }));
}

function buildContent(topic: Topic, domainName: string) {
  const raw = (SAMPLE_CONTENT as Record<string, any>)[topic.slug];
  const body =
    raw?.body ||
    `## ${topic.name}\n\n**${topic.name}** is a core topic in ${domainName} at the ${topic.difficulty} level.\n\nIn this module you will learn the key concepts, common pitfalls, and how ${topic.name} is applied in real VLSI flows. Review the key concepts below, study the example, and then practice with a mock interview or the question bank.\n\n### What you will learn\n\n- The fundamentals of ${topic.name}\n- How ${topic.name} fits into the ${domainName} workflow\n- Typical interview questions and practical trade-offs`;
  const fallbackCode = `// ${topic.name} — ${domainName}\n// Review the core concepts and practice with a hands-on example.\nmodule ${slugify(topic.name).replace(/-/g, '_')}_demo;\n  // Add your implementation and assertions here\nendmodule`;
  return {
    title: raw?.title || topic.name,
    explanationLevel: raw?.explanationLevel || raw?.level || topic.difficulty,
    body,
    code: raw?.code || raw?.examples?.[0] || fallbackCode,
    keyConcepts: raw?.keyConcepts || [topic.name, domainName, `${topic.difficulty} level`],
  };
}

export default function LearningHubPage() {
  const [selectedDomain, setSelectedDomain] = useState('design-verification');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [showContent, setShowContent] = useState(false);

  const domain = DOMAINS.find((d) => d.slug === selectedDomain);

  const allTopics = DOMAINS.flatMap((d) =>
    getTopicsForDomain(d.slug).map((t) => ({ ...t, domainSlug: d.slug, domainName: d.name }))
  );
  const query = searchQuery.trim().toLowerCase();
  const searchResults = query
    ? allTopics.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          (t.domainName || '').toLowerCase().includes(query)
      )
    : null;
  const topics = searchResults || getTopicsForDomain(selectedDomain);

  const selectedTopicObj = allTopics.find(
    (t) => t.domainSlug === selectedDomain && t.slug === selectedTopic
  );
  const content = showContent && selectedTopicObj ? buildContent(selectedTopicObj, selectedTopicObj.domainName) : null;

  const handleDomainSelect = (selected: Domain) => {
    setSelectedDomain(selected.slug);
    setSelectedTopic(null);
    setShowContent(false);
    setSearchQuery('');
  };

  const handleTopicSelect = (topic: Topic & { domainSlug?: string }) => {
    if (topic.domainSlug && topic.domainSlug !== selectedDomain) {
      setSelectedDomain(topic.domainSlug);
      setSearchQuery('');
    }
    setSelectedTopic(topic.slug);
    setShowContent(true);
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Learning Hub</h1>
              <p className="text-gray-400">
                Master VLSI domains with original AI-generated content. Select a domain to begin your learning journey.
              </p>
            </div>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Search topics, concepts..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Domain Selector */}
          <div className="flex flex-wrap gap-3 mb-8">
            {DOMAINS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => handleDomainSelect(d)}
                className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                  selectedDomain === d.slug && !searchResults
                    ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                }`}
              >
                <span className="text-lg mr-2">{d.icon}</span>
                {d.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sidebar - Domains */}
            <div className="lg:col-span-3 space-y-4">
              <GlassCard className="p-6">
                <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-blue-400" />
                  Domains
                </h3>
                <div className="space-y-2">
                  {DOMAINS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleDomainSelect(d)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all text-left ${
                        selectedDomain === d.slug && !searchResults
                          ? 'bg-blue-500/20 border-blue-500 text-white'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <span className="text-lg">{d.icon}</span>
                      <span className="text-sm">{d.name}</span>
                      <div className="ml-auto text-xs font-medium text-gray-400">{d.progress}%</div>
                    </button>
                  ))}
                </div>
              </GlassCard>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-9 space-y-6">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white">
                  {searchResults ? `Search results for "${searchQuery.trim()}"` : domain?.name || 'Select a domain'}
                </h2>
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  {topics.length} Topics
                </span>
              </div>

              {topics.length === 0 ? (
                <GlassCard className="p-10 text-center text-gray-400">
                  No topics match &quot;{searchQuery.trim()}&quot;. Try a different search term.
                </GlassCard>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {topics.map((topic) => (
                    <button
                      key={`${'domainSlug' in topic ? topic.domainSlug : selectedDomain}-${topic.id}`}
                      type="button"
                      onClick={() => handleTopicSelect(topic)}
                      className={`group relative p-6 rounded-xl border transition-all text-left ${
                        selectedTopic === topic.slug && showContent
                          ? 'bg-blue-500/20 border-blue-500 text-white'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="font-bold text-white mb-1">{topic.name}</div>
                          <div className="text-xs text-gray-500">
                            {'domainName' in topic ? `${topic.domainName} • ` : ''}
                            {topic.difficulty}
                          </div>
                        </div>
                      </div>
                      <div className="absolute top-3 right-3">
                        {topic.completed ? (
                          <CheckCircle className="w-5 h-5 text-green-400" />
                        ) : (
                          <Play className="w-5 h-5 text-gray-400" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Content Detail */}
            {content && (
              <div className="lg:col-span-12">
                <GlassCard className="p-6">
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-white mb-1">{content.title}</h2>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs px-2 py-1 rounded ${
                            content.explanationLevel === 'beginner'
                              ? 'bg-green-500/20 text-green-400'
                              : content.explanationLevel === 'intermediate'
                              ? 'text-yellow-400 bg-yellow-500/10'
                              : 'text-red-400 bg-red-500/10'
                          }`}
                        >
                          {content.explanationLevel}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowContent(false);
                        setSelectedTopic(null);
                      }}
                      className="text-sm text-gray-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>

                  <div className="prose prose-invert text-gray-300 max-w-none mb-6 whitespace-pre-line">{content.body}</div>

                  {content.code && (
                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-white mb-2">Example Code</h3>
                      <div className="h-64 overflow-auto border border-white/10 rounded-lg bg-navy-800/50 p-4 text-xs font-mono text-green-400">
                        {content.code}
                      </div>
                    </div>
                  )}

                  {content.keyConcepts && content.keyConcepts.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-lg font-bold text-white mb-3">Key Concepts</h3>
                      <div className="flex flex-wrap gap-2">
                        {content.keyConcepts.map((c: string, i: number) => (
                          <span key={i} className="px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20 text-xs">
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </GlassCard>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
