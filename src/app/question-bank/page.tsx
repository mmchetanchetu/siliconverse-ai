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
    domain: 'Design Verification',
    topic: 'Constraints',
    difficulty: 'intermediate',
    question_type: 'mcq',
    question_text: 'What does the `solve ... before` constraint directive do?',
    options: [
      'Solves variables in the order specified, useful for interdependent variables',
      'Enables randomization of the constrained variables only',
      'Disables the constraint solver and uses system defaults',
      'Runs the constraint solver before the block declaration',
    ],
    correct_answer: 'Solves variables in the order specified, useful for interdependent variables',
    explanation: '`solve ... before` forces the solver to resolve the variables on the left-hand side after the variables on the right-hand side have been resolved. This is essential when variables are interdependent and the default order would lead to unconstrained or invalid values.',
    ai_generated: false,
  },
  {
    id: 'q4',
    domain: 'Design Verification',
    topic: 'Assertions (SVA)',
    difficulty: 'beginner',
    question_type: 'mcq',
    question_text: 'Which SVA operator checks that a property holds consecutively for N clock cycles?',
    options: ['##[N:$]', '##[1:N]', '#1', '&&'],
    correct_answer: '##[N:$]',
    explanation: 'The sequence ##[N:$] means the property holds for at least N and at most $ (infinite) consecutive clock cycles. It is the go-to operator for checking sustained behavior.',
    ai_generated: false,
  },
  {
    id: 'q5',
    domain: 'Design Verification',
    topic: 'Coverage',
    difficulty: 'intermediate',
    question_type: 'true-false',
    question_text: 'Covergroup bins are automatically weighted by the simulator to prioritize under-covered values.',
    correct_answer: 'False',
    explanation: 'Bins are not weighted by default. To prioritize under-covered values, you must use the `weight` option inside the bin definition or use `bins` with `options { binsextrapolation := 1; }`.',
    ai_generated: false,
  },
  {
    id: 'q6',
    domain: 'Design Verification',
    topic: 'UVM RAL',
    difficulty: 'advanced',
    question_type: 'coding',
    question_text: 'Write a UVM RAL adapter that converts a `uvm_reg::write` to an APB `PADDR` transfer.',
    correct_answer: 'See explanation.',
    explanation: 'The adapter implements `reg2bus` method: assign PADDR = reg.get_address(), PWDATA = reg.get(), PWRITE = 1, and wait for PREADY. Then in `bus2reg`, read PRDATA back into the register mirror via `reg.write()` or direct poke. Use `uvm_reg_predictor` attached to the monitor\'s analysis port for consistency check.',
    ai_generated: false,
  },
  {
    id: 'q7',
    domain: 'Design Verification',
    topic: 'Sequences',
    difficulty: 'intermediate',
    question_type: 'mcq',
    question_text: 'What is the difference between `start_item` and `finish_item` in UVM sequences?',
    options: [
      'start_item begins the sequence body; finish_item ends it and sends the item to the driver',
      'start_item is for sequences; finish_item is for sequences items only',
      'start_item acquires the sequencer; finish_item releases it and records the response',
      'There is no difference; they are aliases',
    ],
    correct_answer: 'start_item acquires the sequencer; finish_item releases it and records the response',
    explanation: '`start_item` is called by the sequence at the beginning of each iteration to acquire a sequence item from the sequencer. `finish_item` is called at the end to send the response (including any collected coverage) back to the sequencer and driver. Together they form the standard UVM sequence-item lifecycle.',
    ai_generated: false,
  },
  {
    id: 'q8',
    domain: 'Design Verification',
    topic: 'Formal Verification',
    difficulty: 'advanced',
    question_type: 'descriptive',
    question_text: 'What is the key difference between BMC and k-induction as formal verification methods?',
    options: [
      'BMC checks a fixed depth; k-induction proves the property for all time if the base case and inductive step succeed',
      'BMC is for sequential designs; k-induction is for combinational only',
      'BMC uses assertions; k-induction uses cover properties',
      'BMC is faster but less thorough; k-induction is always slower',
    ],
    correct_answer: 'BMC checks a fixed depth; k-induction proves the property for all time if the base case and inductive step succeed',
    explanation: 'Bounded Model Checking (BMC) unrolls the design for N cycles and checks for a counterexample up to that depth. k-induction adds a base case (true for k cycles) and an inductive step (if true for N..N+k, then true for all N). If both hold, the property is proven for all time.',
    ai_generated: false,
  },
  {
    id: 'q9',
    domain: 'Design Verification',
    topic: 'Clocking Blocks',
    difficulty: 'beginner',
    question_type: 'mcq',
    question_text: 'In a clocking block, what does `default input #1step` do?',
    options: [
      'Declares the default input delay as 1 clock step',
      'Latches the input value for 1 cycle',
      'Defaults all signals to have 1 step input skew',
      'Disables the clocking block',
    ],
    correct_answer: 'Defaults all signals to have 1 step input skew',
    explanation: '`default input #1step` sets the default input delay to 1 clock step for all signals listed in the clocking block that do not have an explicit delay. This simplifies timing checks and ensures consistent input sampling.',
    ai_generated: false,
  },
  {
    id: 'q10',
    domain: 'Design Verification',
    topic: 'UVM Reporting',
    difficulty: 'intermediate',
    question_type: 'true-false',
    question_text: '`uvm_report_error` can be configured to halt the simulation if the severity is set to error.',
    correct_answer: 'True',
    explanation: 'By default `uvm_report_error` logs the message. However, if you set the UVM reporting field `verbosity` or use `uvm_report_max_freq` / `uvm_report_verbosity` with halting enabled, errors can be configured to abort the simulation.',
    ai_generated: false,
  },
  {
    id: 'q11',
    domain: 'Design Verification',
    topic: 'Verification Planning',
    difficulty: 'advanced',
    question_type: 'descriptive',
    question_text: 'What is a traceability matrix and why is it critical for signoff?',
    correct_answer: 'A table mapping each verification feature to its test, coverage item, and pass/fail status; critical for signoff because it provides evidence that all spec requirements have been verified, measured, and signed off by stakeholders.',
    explanation: 'A traceability matrix links spec requirements → verification features → test cases → coverage items → results. Without it, signoff is a guess; with it, you can show exactly what was verified, what remains open, and why any gaps exist.',
    ai_generated: false,
  },
  {
    id: 'q12',
    domain: 'Design Verification',
    topic: 'Emulation',
    difficulty: 'advanced',
    question_type: 'mcq',
    question_text: 'What is the primary difference between FPGA-based emulation and simulation acceleration?',
    options: [
      'Emulation runs at near-real speed with full ISS support; acceleration uses a host compiler for critical paths only',
      'Emulation is for pre-silicon software bring-up; acceleration is for pre-silicon DV only',
      'Emulation uses proprietary transactors; acceleration uses standard UVM',
      'There is no meaningful difference',
    ],
    correct_answer: 'Emulation runs at near-real speed with full ISS support; acceleration uses a host compiler for critical paths only',
    explanation: 'FPGA-based emulation places the full design (including RTL, memory models, and often embedded software/ISS) on the emulation box, running at near-real-time speeds. Simulation acceleration keeps the design on a host workstation and offloads only the critical timing paths to FPGA hardware, leaving the remainder in simulation time.',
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
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold mb-2">Question Bank</h1>
              <p className="text-gray-400">
                Search, filter, and practice VLSI interview questions across all domains.
              </p>
            </div>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                id="search questions"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions..."
                className="w-full rounded-xl border border-white/10 bg-navy-800 py-2.5 pl-9 pr-10 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div>
              <label
                htmlFor="domain-filter"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-400"
              >
                Domain
              </label>
              <select
                id="domain-filter"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-navy-800 px-4 py-3 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
              >
                <option value="All Domains">All Domains</option>
                {['Design Verification', 'RTL Design', 'STA', 'DFT'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="difficulty-filter"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-400"
              >
                Difficulty
              </label>
              <select
                id="difficulty-filter"
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-navy-800 px-4 py-3 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
              >
                <option value="All Difficulties">All Difficulties</option>
                {['Beginner', 'Intermediate'].map((d) => (
                  <option key={d} value={d.toLowerCase()}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Filtered question list */}
          <div className="space-y-4">
            {filteredQuestions.length === 0 ? (
              <GlassCard className="p-10 text-center text-gray-400">
                <p>No questions match your filters.</p>
                <button
                  onClick={clearFilters}
                  className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  Clear filters
                </button>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredQuestions.map((question) => (
                  <GlassCard
                    key={question.id}
                    className="p-6 hover:border-blue-500/50 transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-bold text-lg text-white mb-1">
                          {question.question_text}
                        </h3>
                        <span className="text-xs font-medium text-gray-400">
                          {question.topic} · {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-bold rounded px-2 py-1 ${
                          question.difficulty === 'beginner'
                            ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                            : question.difficulty === 'intermediate'
                              ? 'bg-yellow-500/10 text-yellow-300 border border-yellow-500/20'
                              : 'text-red-400 bg-red-500/10 border border-red-500/20'
                        }`}
                      >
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
          </div>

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
                      <span
                        className={`text-xs px-2 py-1 rounded ${
                          selectedQuestion.difficulty === 'beginner'
                            ? 'bg-green-500/10 text-green-400'
                            : selectedQuestion.difficulty === 'intermediate'
                              ? 'bg-yellow-500/10 text-yellow-300'
                              : 'text-red-400 bg-red-500/10 border border-red-500/20'
                        }`}
                      >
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
                          className={`flex items-center gap-3 p-3 rounded-lg border ${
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
                    className="flex-1 py-4 bg-gradient-to-r from-blue-500 to-green-400 text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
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
