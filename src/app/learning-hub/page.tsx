'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search, BookOpen, Code, GraduationCap, Play, ChevronRight } from 'lucide-react';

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

export default function LearningHubPage() {
  const [selectedDomain, setSelectedDomain] = useState<string | null>('design-verification');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [showContent, setShowContent] = useState(false);

  const domain = DOMAINS.find(d => d.slug === selectedDomain);
  const topics = selectedDomain ? TOPICS[selectedDomain] || [] : [];
  const selectedTopicObj = topics.find(t => t.slug === selectedTopic);
  const content = selectedTopicObj ? SAMPLE_CONTENT[selectedTopicObj.slug] : null;

  const handleDomainSelect = (domain: Domain) => {
    setSelectedDomain(domain.slug);
    setSelectedTopic(null);
    setShowContent(false);
  };

  const handleTopicSelect = (topic: Topic) => {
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
            {DOMAINS.map((domain) => (
              <button
                key={domain.id}
                onClick={() => handleDomainSelect(domain)}
                className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                  selectedDomain === domain.slug
                    ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                }`}
              >
                <span className="text-lg mr-2">{domain.icon}</span>
                {domain.name}
              </div>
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
                  {DOMAINS.map((domain) => (
                    <button
                      key={domain.id}
                      onClick={() => handleDomainSelect(domain)}
                      className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
                        selectedDomain === domain.slug
                          ? 'bg-blue-500/20 border-blue-500 text-white'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <span className="text-lg">{domain.icon}</span>
                      <span className="text-sm">{domain.name}</span>
                      <div className="ml-auto text-xs font-medium text-gray-400">
                        {domain.progress}%
                      </span>
                    </div>
                  ))}
                </div>
              </GlassCard>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-9 space-y-6">
              {/* Topic List */}
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white">{domain?.name || 'Select a domain'}</h2>
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  {topics.length} Topics
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {topics.map((topic) => (
                  <button
                    key={topic.id}
                    onClick={() => handleTopicSelect(topic)}
                    className={`group relative p-6 rounded-xl border transition-all ${
                      selectedTopic === topic.slug
                        ? 'bg-blue-500/20 border-blue-500 text-white'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <div className="font-bold text-white mb-1">{topic.name}</div>
                        <div className="text-xs text-gray-500">{topic.difficulty}</span>
                      </div>
                    </div>
                    <div className="absolute top-3 right-3">
                      {topic.status === 'completed' ? (
                        <CheckCircle className="w-5 h-5 text-green-400" />
                      ) : (
                        <Play className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Content Detail */}
            {showContent && selectedTopicObj && content && (
              <GlassCard className="p-6">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h2 className="text-2xl font-bold text-white mb-1">{content.title}</h2>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded ${
                        content.explanationLevel === 'beginner' ? 'bg-green-500/20 text-green-400' :
                        content.explanationLevel === 'intermediate' ? 'text-yellow-400' : 'text-red-400'
                      }`}>
                        {content.explanationLevel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="prose prose-invert text-gray-300 max-w-none mb-6 whitespace-pre-line">
                  {content.body}
                </div>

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
                      {content.keyConcepts.map((c, i) => (
                        <span key={i} className="px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20 text-xs">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </GlassCard>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

