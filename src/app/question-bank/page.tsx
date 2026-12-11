'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search, Code, Play, TrendingUp, CheckCircle, Filter } from 'lucide-react';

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
  ai_generated: boolean;
  company_tag?: string;
}

export default function QuestionBankPage() {
  const [questions, setQuestions] = useState<any[]>([
    {
      id: 'q1',
      domain: 'Design Verification',
      topic: 'SystemVerilog Basics',
      difficulty: 'beginner',
      question_type: 'mcq',
      question_text: 'What is the difference between logic and reg in SystemVerilog?',
      options: ['logic is 4-state, reg is 2-state', 'logic is 2-state, reg is 4-state', 'They are identical', 'logic is for inputs only'],
      correct_answer: 'logic is 4-state, reg is 2-state',
      explanation: 'logic is a 4-state data type that can hold 0, 1, x, or z values, while reg in Verilog is primarily used for sequential logic.',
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
    },
    {
      id: 'q4',
      domain: 'STA',
      topic: 'Setup/Hold',
      difficulty: 'intermediate',
      question_type: 'descriptive',
      question_text: 'What is the difference between setup and hold violations?',
      correct_answer: 'Setup violation occurs when data arrives too late at the capture flop before the clock edge. Hold violation occurs when data changes too soon after the clock edge.',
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
    },
  ]);

  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);

  const handleViewQuestion = (question: Question) => {
    setSelectedQuestion(question);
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
                placeholder="Search questions..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-8">
            <button className="px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-all">
              All Domains
            </button>
            <button className="px-4 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
              Design Verification
            </button>
            <button className="px-4 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
              RTL Design
            </button>
            <button className="px-4 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
              STA
            </button>
            <button
              className={`px-4 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-white transition-colors`}
            >
              All Difficulties
            </button>
          </div>

          {/* Questions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {questions.map((question) => (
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
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-blue-300 transition-colors"
                    onClick={() => handleViewQuestion(question)}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    View Question
                  </button>
                </div>
              </GlassCard>
            ))}
          </div>

          {/* Question Detail Modal/Detail View */}
          {selectedQuestion && (
            <div className="GlassCard p-6 fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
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
                  onClick={() => setSelectedQuestion(null)}
                  className="p-2 rounded-lg text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-6">
                <div className="prose prose-invert text-gray-300 max-w-none">
                  {selectedQuestion.question_text}
                </div>
                {selectedQuestion.options && (
                  <div className="mt-6">
                    <h4 className="font-bold text-white mb-3">Options</h3>
                    {selectedQuestion.options.map((option, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-3 rounded-lg border border-white/10 bg-white/5">
                        <div className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center text-xs font-bold text-white">
                          {String.fromCharCode(65 + idx)}
                        </div>
                        <span className="text-sm text-gray-300">{option}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-6">
                  <h4 className="font-bold text-white mb-3">Explanation</h3>
                  <div className="prose prose-invert text-gray-300 max-w-none">
                    {selectedQuestion.explanation}
                  </div>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setSelectedQuestion(null)}
                  className="flex-1 py-4 border border-white/10 text-gray-400 font-medium rounded-lg hover:bg-white/5 hover:text-white transition-all"
                >
                  Close
                </button>
                <button
                  className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Attempt Question
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

