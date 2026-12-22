'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search, Play, X } from 'lucide-react';

interface Question {
  id: string;
  domain: string;
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  question_type: 'mcq' | 'descriptive' | 'coding' | 'debugging' | 'scenario';
  question_text: string;
  options?: string[];
  correct_answer?: string;
  explanation?: string;
  example_code?: string;
  ai_generated: boolean;
  company_tag?: string;
}

const QUESTIONS: Question[] = [
  {
    id: 'q1',
    domain: 'Design Verification',
    topic: 'SystemVerilog Basics',
    difficulty: 'beginner',
    question_type: 'mcq',
    question_text: 'In SystemVerilog, what is the difference between logic and reg?',
    options: [
      'logic is 4-state and reg is 2-state',
      'They are synonymous 4-state variable types (reg is a legacy Verilog keyword)',
      'logic is 2-state and reg is 4-state',
      'logic can only be used inside classes',
    ],
    correct_answer: 'They are synonymous 4-state variable types (reg is a legacy Verilog keyword)',
    explanation: 'In SystemVerilog, logic is the canonical 4-state variable data type and reg is retained as a synonym for logic for Verilog compatibility. Both can hold 0, 1, X and Z. The 2-state counterpart is bit (and integer types such as int and byte are also 2-state).',
    ai_generated: false,
  },
  {
    id: 'q2',
    domain: 'Design Verification',
    topic: 'UVM Phases',
    difficulty: 'intermediate',
    question_type: 'descriptive',
    question_text: 'Explain the difference between UVM build_phase and run_phase.',
    correct_answer: 'build_phase is for constructing components and setting configuration, while run_phase is the main time-consuming phase where stimulus is generated and driven.',
    explanation: 'build_phase is top-down (parent to child), run_phase is parallel across all components.',
    ai_generated: false,
  },
  {
    id: 'q3',
    domain: 'RTL Design',
    topic: 'FSM Design',
    difficulty: 'beginner',
    question_type: 'coding',
    question_text: 'Write a SystemVerilog module for a 2-bit counter with synchronous reset.',
    example_code: `module counter_2bit (
  input clk,
  input rst_n,
  output logic [1:0] count
);
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      count <= 2'b00;
    else
      count <= count + 1'b1;
  end
endmodule`,
    explanation: 'Use non-blocking assignments in always_ff and reset the counter to 2\'b00.',
    ai_generated: false,
  },
  {
    id: 'q4',
    domain: 'STA',
    topic: 'Setup/Hold',
    difficulty: 'intermediate',
    question_type: 'descriptive',
    question_text: 'What is the difference between setup and hold violations?',
    correct_answer: 'Setup violation occurs when data arrives too late at the capture flop before the clock edge. Hold violation occurs when data changes too soon after the clock edge.',
    explanation: 'Setup checks the data path delay against clock period; hold checks that data stays stable after the clock edge.',
    ai_generated: false,
  },
  {
    id: 'q5',
    domain: 'DFT',
    topic: 'Scan Design',
    difficulty: 'beginner',
    question_type: 'mcq',
    question_text: 'What is the primary purpose of scan chains in DFT?',
    options: ['To increase circuit speed', 'To provide observability and controllability of internal flip-flops', 'To reduce power consumption', 'To implement clock gating'],
    correct_answer: 'To provide observability and controllability of internal flip-flops',
    explanation: 'Scan chains allow internal flip-flops to be connected in a shift register pattern, allowing test patterns to be shifted in and responses to be shifted out for testing.',
    ai_generated: false,
  },
];

const DOMAIN_FILTERS = ['All Domains', 'Design Verification', 'RTL Design', 'STA', 'DFT'];
const DIFFICULTY_FILTERS = ['All Difficulties', 'Beginner', 'Intermediate'];

export default function QuestionBankPage() {
  const router = useRouter();
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('All Domains');
  const [difficultyFilter, setDifficultyFilter] = useState('All Difficulties');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setSearchQuery(q);
  }, []);

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return QUESTIONS.filter((q) => {
      const matchesDomain = domainFilter === 'All Domains' || q.domain === domainFilter;
      const matchesDifficulty =
        difficultyFilter === 'All Difficulties' || q.difficulty === difficultyFilter.toLowerCase();
      const matchesSearch =
        !query ||
        q.question_text.toLowerCase().includes(query) ||
        q.topic.toLowerCase().includes(query) ||
        q.domain.toLowerCase().includes(query);
      return matchesDomain && matchesDifficulty && matchesSearch;
    });
  }, [searchQuery, domainFilter, difficultyFilter]);

  const clearFilters = () => {
    setSearchQuery('');
    setDomainFilter('All Domains');
    setDifficultyFilter('All Difficulties');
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
              <h1 className="text-3xl font-bold mb-2">Question Bank</h1>
              <p className="text-gray-400">
                Search, filter, and practice VLSI interview questions across all domains.
              </p>
            </div>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-4">
            {DOMAIN_FILTERS.map((domain) => (
              <button
                key={domain}
                type="button"
                onClick={() => setDomainFilter(domain)}
                className={`px-4 py-2 rounded-lg border transition-all ${
                  domainFilter === domain
                    ? 'border-blue-500 bg-blue-500/20 text-white'
                    : 'border-white/10 text-gray-300 hover:bg-white/5 hover:text-white'
                } ${domain !== 'All Domains' ? 'text-sm' : ''}`}
              >
                {domain}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 mb-8">
            {DIFFICULTY_FILTERS.map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                onClick={() => setDifficultyFilter(difficulty)}
                className={`px-4 py-2 rounded-lg border text-sm transition-all ${
                  difficultyFilter === difficulty
                    ? 'border-blue-500 bg-blue-500/20 text-white'
                    : 'border-white/10 text-gray-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {difficulty}
              </button>
            ))}
          </div>

          {/* Questions Grid */}
          {filteredQuestions.length === 0 ? (
            <GlassCard className="p-16 text-center">
              <Search className="w-12 h-12 mx-auto text-gray-700 mb-4" />
              <h3 className="font-bold text-xl mb-2">No questions found</h3>
              <p className="text-gray-400 mb-6">Try adjusting your search or filter criteria.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="px-6 py-2 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all"
              >
                Clear Filters
              </button>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredQuestions.map((question) => (
                <GlassCard
                  key={question.id}
                  className="p-6 hover:border-blue-500/50 transition-all cursor-pointer group"
                  onClick={() => setSelectedQuestion(question)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-lg mb-2">{question.question_text}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-1 rounded border border-blue-500/20">
                          {question.question_type.toUpperCase()}
                        </span>
                        <span className="text-xs font-bold text-gray-500 border border-white/10 px-2 py-1 rounded">
                          {question.domain}
                        </span>
                      </div>
                    </div>
                    <span className={`text-xs font-bold rounded px-2 py-1 ${
                      question.difficulty === 'beginner'
                        ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                        : question.difficulty === 'intermediate'
                        ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                        : 'text-red-400 bg-red-500/10 border border-red-500/20'
                    }`}>
                      {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-6">
                    <button
                      type="button"
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-blue-300 transition-colors"
                      onClick={(e) => { e.stopPropagation(); setSelectedQuestion(question); }}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      View Question
                    </button>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}

          {/* Question Detail Modal */}
          {selectedQuestion && (
            <>
              <div
                className="fixed inset-0 z-40 bg-black/60"
                onClick={() => setSelectedQuestion(null)}
              />
              <div className="GlassCard p-6 fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-2xl font-bold text-white">{selectedQuestion.question_text}</h3>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-xs px-2 py-1 rounded ${selectedQuestion.difficulty === 'beginner' ? 'bg-green-500/10 text-green-400' : selectedQuestion.difficulty === 'intermediate' ? 'bg-yellow-500/10 text-yellow-400' : 'text-red-400 bg-red-500/10 border border-red-500/20'}`}>
                        {selectedQuestion.difficulty.charAt(0).toUpperCase() + selectedQuestion.difficulty.slice(1)}
                      </span>
                      <span className="text-xs px-2 py-1 rounded bg-white/10 text-gray-400 border border-white/10">
                        {selectedQuestion.question_type.toUpperCase()}
                      </span>
                      <span className="text-xs px-2 py-1 rounded bg-white/10 text-gray-400 border border-white/10">
                        {selectedQuestion.domain}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close question"
                    onClick={() => setSelectedQuestion(null)}
                    className="p-2 rounded-lg text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-6">
                  {selectedQuestion.options && (
                    <div className="mt-6">
                      <h4 className="font-bold text-white mb-3">Options</h4>
                      {selectedQuestion.options.map((option, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 p-3 mb-2 rounded-lg border ${
                            option === selectedQuestion.correct_answer
                              ? 'border-green-500/40 bg-green-500/10'
                              : 'border-white/10 bg-white/5'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center text-xs font-bold text-white">
                            {String.fromCharCode(65 + idx)}
                          </div>
                          <span className="text-sm text-gray-300">{option}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedQuestion.example_code && (
                    <div>
                      <h4 className="font-bold text-white mb-3">Example Solution</h4>
                      <pre className="p-4 rounded-lg bg-navy-900 border border-white/10 text-xs text-blue-200 overflow-x-auto">
                        <code>{selectedQuestion.example_code}</code>
                      </pre>
                    </div>
                  )}

                  {selectedQuestion.explanation && (
                    <div className="mt-6">
                      <h4 className="font-bold text-white mb-3">Explanation</h4>
                      <div className="prose prose-invert text-gray-300 max-w-none">
                        {selectedQuestion.explanation}
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedQuestion(null)}
                    className="flex-1 py-4 border border-white/10 text-gray-400 font-medium rounded-lg hover:bg-white/5 hover:text-white transition-all"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSelectedQuestion(null); router.push('/interviews'); }}
                    className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Practice in Mock Interview
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
