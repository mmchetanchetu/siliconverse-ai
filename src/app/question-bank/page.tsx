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
  question_type: 'mcq' | 'true-false' | 'descriptive' | 'coding' | 'debugging' | 'scenario';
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
    explanation:
      'In SystemVerilog, logic is the canonical 4-state variable data type and reg is retained as a synonym for logic for Verilog compatibility. Both can hold 0, 1, X and Z. The 2-state counterpart is bit (and integer types such as int and byte are also 2-state).',
    ai_generated: false,
  },
  {
    id: 'q2',
    domain: 'Design Verification',
    topic: 'UVM Phases',
    difficulty: 'intermediate',
    question_type: 'descriptive',
    question_text: 'Explain the difference between UVM build_phase and run_phase.',
    correct_answer:
      'build_phase is for constructing components and setting configuration, while run_phase is the main time-consuming phase where stimulus is generated and driven.',
    explanation:
      'build_phase is a function phase that runs top-down (parent before child) at time 0, so every component exists and is configured before simulation starts. run_phase is a task phase in which all components run in parallel; it consumes simulation time and is where drivers, monitors and sequences do their work.',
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
    explanation:
      '`solve ... before` tells the solver to choose values for the left-hand variables before the right-hand ones, which changes the distribution of solutions when variables are interdependent. It does not change which solutions are legal.',
    ai_generated: false,
  },
  {
    id: 'q4',
    domain: 'Design Verification',
    topic: 'Assertions (SVA)',
    difficulty: 'beginner',
    question_type: 'mcq',
    question_text: 'In SVA, which sequence repetition operator means a sequence matches for exactly N consecutive clock ticks?',
    options: ['[->N]', '[*N]', '##N', '[=N]'],
    correct_answer: '[*N]',
    explanation:
      '`[*N]` is consecutive repetition: the sequence must match N times in a row without gaps. `##N` inserts a delay of N cycles, while `[->N]` and `[=N]` are goto and non-consecutive repetition operators.',
    ai_generated: false,
  },
  {
    id: 'q5',
    domain: 'Design Verification',
    topic: 'Coverage',
    difficulty: 'intermediate',
    question_type: 'true-false',
    question_text:
      'By default, a coverpoint bin counts as covered once it has been hit at least once (option.at_least defaults to 1).',
    correct_answer: 'True',
    explanation:
      'Coverpoint coverage is the ratio of bins that reached the hit threshold to the total number of bins. option.at_least sets that threshold and defaults to 1, so one hit is enough for a bin to count as covered.',
    ai_generated: false,
  },
  {
    id: 'q6',
    domain: 'Design Verification',
    topic: 'UVM RAL',
    difficulty: 'advanced',
    question_type: 'coding',
    question_text: 'Write a UVM RAL adapter that converts a `uvm_reg::write` to an APB transfer.',
    correct_answer: 'See explanation.',
    explanation:
      'Extend uvm_reg_adapter and implement two methods. reg2bus(const ref uvm_reg_bus_op rw) creates an APB sequence item, sets PWRITE = (rw.kind == UVM_WRITE), PADDR = rw.addr and PWDATA = rw.data, and returns it. bus2reg(uvm_sequence_item bus_item, ref uvm_reg_bus_op rw) casts the item back to APB, fills rw.kind, rw.addr and rw.data (PRDATA for reads), and sets rw.status to UVM_NOT_OK when PSLVERR is asserted, otherwise UVM_IS_OK. Attach the adapter to the register map with map.set_sequencer(sequencer, adapter).',
    ai_generated: false,
  },
  {
    id: 'q7',
    domain: 'Design Verification',
    topic: 'Sequences',
    difficulty: 'intermediate',
    question_type: 'mcq',
    question_text: 'What is the difference between start_item and finish_item in UVM sequences?',
    options: [
      'start_item waits for the sequencer to grant access; finish_item sends the item to the driver and waits for item_done',
      'start_item sends the item to the driver; finish_item waits for the response',
      'start_item creates the item; finish_item randomizes it',
      'There is no difference; they are aliases used only with uvm_do macros',
    ],
    correct_answer:
      'start_item waits for the sequencer to grant access; finish_item sends the item to the driver and waits for item_done',
    explanation:
      'A sequence typically creates an item, calls start_item(item) to request sequencer access (the item may be randomized before or after start_item), then calls finish_item(item), which sends the item to the driver and blocks until the driver calls item_done().',
    ai_generated: false,
  },
  {
    id: 'q8',
    domain: 'Design Verification',
    topic: 'Formal Verification',
    difficulty: 'advanced',
    question_type: 'mcq',
    question_text: 'What is the key difference between bounded model checking (BMC) and k-induction?',
    options: [
      'BMC checks for counterexamples up to a fixed depth; k-induction can prove a property for all time if the base case and inductive step both succeed',
      'BMC is for sequential designs; k-induction is for combinational designs only',
      'BMC uses assertions; k-induction uses only cover properties',
      'BMC is faster and always proves the property for all time; k-induction only finds bounded counterexamples',
    ],
    correct_answer:
      'BMC checks for counterexamples up to a fixed depth; k-induction can prove a property for all time if the base case and inductive step both succeed',
    explanation:
      'Bounded model checking unrolls the design for a fixed number of cycles and reports a counterexample if one exists up to that depth, but it does not prove the property beyond it. k-induction tries to prove the property: the base case verifies it from reset for the first k cycles, and the inductive step assumes it holds for k consecutive states and shows it holds in the next state. When both succeed the proof holds for all time.',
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
      'Makes every input sample in the Preponed region of the clocking event unless a signal overrides it',
      'Delays every input by one clock cycle',
      'Defaults every signal to an output skew of one time unit',
      'Disables input sampling so only outputs are driven',
    ],
    correct_answer:
      'Makes every input sample in the Preponed region of the clocking event unless a signal overrides it',
    explanation:
      'With `default input #1step`, clocking-block inputs are sampled immediately before the clocking event (in the Preponed region), giving the pre-edge value. Signals can still specify their own input or output skew.',
    ai_generated: false,
  },
  {
    id: 'q10',
    domain: 'Design Verification',
    topic: 'UVM Reporting',
    difficulty: 'intermediate',
    question_type: 'true-false',
    question_text: 'UVM_ERROR always terminates the simulation immediately, even without any configuration.',
    correct_answer: 'False',
    explanation:
      'The default action for UVM_ERROR is to display the message and count it, so the simulation continues. To stop on errors, configure the report action (for example set_report_severity_action(UVM_ERROR, UVM_DISPLAY | UVM_EXIT)) or set a quit count with uvm_report_server::get_server().set_max_quit_count(n). UVM_FATAL is the severity whose default action exits.',
    ai_generated: false,
  },
  {
    id: 'q11',
    domain: 'Design Verification',
    topic: 'Verification Planning',
    difficulty: 'advanced',
    question_type: 'descriptive',
    question_text: 'What is a traceability matrix and why is it critical for signoff?',
    correct_answer:
      'A table mapping each verification feature to its test, coverage item, and pass/fail status; critical for signoff because it provides evidence that all spec requirements have been verified, measured, and signed off by stakeholders.',
    explanation:
      'A traceability matrix links spec requirements to verification features, test cases, coverage items and results. Without it, signoff is a guess; with it, you can show exactly what was verified, what remains open, and why any gaps exist.',
    ai_generated: false,
  },
  {
    id: 'q12',
    domain: 'Design Verification',
    topic: 'Emulation',
    difficulty: 'advanced',
    question_type: 'mcq',
    question_text: 'Which statement best describes FPGA-based emulation compared with simulation acceleration?',
    options: [
      'Emulation maps the whole design onto the emulator and runs at high speed with limited visibility; acceleration keeps part of the system in a host simulator and offloads high-activity logic to the FPGA',
      'Emulation runs in a host simulator; acceleration runs only on an FPGA',
      'Acceleration is faster than emulation because more of the design runs on hardware',
      'Emulation is only used for RTL lint; acceleration is used to run UVM tests',
    ],
    correct_answer:
      'Emulation maps the whole design onto the emulator and runs at high speed with limited visibility; acceleration keeps part of the system in a host simulator and offloads high-activity logic to the FPGA',
    explanation:
      'Emulation compiles the full design into dedicated emulation hardware, giving MHz-range execution for software bring-up and large regressions, but debug visibility and recompilation speed are more constrained. Simulation acceleration links a host simulator running the testbench with FPGA hardware running the design, so testbench/OS code stays flexible while time-consuming RTL runs faster.',
    ai_generated: false,
  },
  {
    id: 'q13',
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
  always_ff @(posedge clk) begin
    if (!rst_n)
      count <= 2'b00;
    else
      count <= count + 2'b01;
  end
endmodule`,
    explanation:
      'Use non-blocking assignments in always_ff. The active-low rst_n is checked inside the posedge clk block, so the reset is synchronous and takes effect only on the next rising clock edge.',
    ai_generated: false,
  },
  {
    id: 'q14',
    domain: 'STA',
    topic: 'Setup/Hold',
    difficulty: 'intermediate',
    question_type: 'descriptive',
    question_text: 'What is the difference between setup and hold violations?',
    correct_answer:
      'Setup violation occurs when data arrives too late at the capture flop before the clock edge. Hold violation occurs when data changes too soon after the clock edge.',
    explanation:
      'Setup checks the data path delay against the clock period (data must be stable a setup time before the capture edge); hold checks that data stays stable after the clock edge for at least the hold time. Setup depends on the clock period, hold does not.',
    ai_generated: false,
  },
  {
    id: 'q15',
    domain: 'DFT',
    topic: 'Scan Design',
    difficulty: 'beginner',
    question_type: 'mcq',
    question_text: 'What is the primary purpose of scan chains in DFT?',
    options: [
      'To increase circuit speed',
      'To provide observability and controllability of internal flip-flops',
      'To reduce power consumption',
      'To implement clock gating',
    ],
    correct_answer: 'To provide observability and controllability of internal flip-flops',
    explanation:
      'Scan chains connect internal flip-flops into shift registers in test mode, allowing test patterns to be shifted in and responses to be shifted out. That gives test tools controllability of internal state and observability of internal state, making faults inside sequential logic testable.',
    ai_generated: false,
  },
];

const DOMAIN_FILTERS = ['All Domains', 'Design Verification', 'RTL Design', 'STA', 'DFT'];
const DIFFICULTY_FILTERS = ['All Difficulties', 'Beginner', 'Intermediate', 'Advanced'];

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
      const haystack = [
        q.question_text,
        q.topic,
        q.domain,
        q.options ? q.options.join(' ') : '',
      ]
        .join(' ')
        .toLowerCase();
      const matchesSearch = haystack.includes(query);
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
              <label htmlFor="question-search" className="sr-only">
                Search questions
              </label>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                id="question-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions..."
                className="w-full rounded-xl border border-white/10 bg-navy-800 py-2.5 pl-9 pr-10 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="mb-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Domain
              </span>
              {DOMAIN_FILTERS.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  aria-pressed={domainFilter === domain}
                  onClick={() => setDomainFilter(domain)}
                  className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                    domainFilter === domain
                      ? 'border-blue-500/60 bg-blue-500/20 text-blue-200'
                      : 'border-white/10 bg-navy-800 text-gray-300 hover:bg-white/5'
                  }`}
                >
                  {domain}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Difficulty
              </span>
              {DIFFICULTY_FILTERS.map((difficulty) => (
                <button
                  key={difficulty}
                  type="button"
                  aria-pressed={difficultyFilter === difficulty}
                  onClick={() => setDifficultyFilter(difficulty)}
                  className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                    difficultyFilter === difficulty
                      ? 'border-green-500/60 bg-green-500/20 text-green-200'
                      : 'border-white/10 bg-navy-800 text-gray-300 hover:bg-white/5'
                  }`}
                >
                  {difficulty}
                </button>
              ))}
            </div>
          </div>

          {/* Filtered question list */}
          <div className="space-y-4">
            {filteredQuestions.length === 0 ? (
              <GlassCard className="p-10 text-center text-gray-400">
                <p>No questions found</p>
                <button
                  onClick={clearFilters}
                  className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  Clear Filters
                </button>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredQuestions.map((question) => (
                  <GlassCard
                    key={question.id}
                    className="p-6 hover:border-blue-500/50 transition-all cursor-pointer"
                    onClick={() => setSelectedQuestion(question)}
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
                          className={`flex items-center gap-3 p-3 rounded-lg border mb-2 ${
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

                  {!selectedQuestion.options && selectedQuestion.correct_answer && (
                    <div className="mt-6 rounded-lg border border-green-500/30 bg-green-500/10 p-4">
                      <h4 className="font-bold text-white mb-2">Model Answer</h4>
                      <p className="text-sm text-gray-200">{selectedQuestion.correct_answer}</p>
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
