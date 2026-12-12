'use client';

import { useState } from 'react';
import { Code2, Play, Bug, CheckCircle, XCircle, ArrowRight, Info } from 'lucide-react';

interface QuestionCardProps {
  question: {
    id: string;
    question_text: string;
    question_type: 'mcq' | 'descriptive' | 'coding' | 'debugging' | 'scenario';
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    domain: string;
    topic: string;
    options?: string[];
    correct_answer?: string;
    user_answer?: string;
    score?: number;
    ai_analysis?: any;
    order_index?: number;
  };
  onSubmit?: (questionId: string, answer: string) => void;
  selectedAnswer?: string;
  isReadOnly?: boolean;
}

export default function QuestionCard({
  question,
  onSubmit,
  selectedAnswer,
  isReadOnly = false,
}: QuestionCardProps) {
  const [userAnswer, setUserAnswer] = useState(selectedAnswer || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const handleSubmit = () => {
    if (isSubmitting || !userAnswer && question.question_type !== 'descriptive') return;
    setIsSubmitting(true);
    onSubmit?.(question.id, userAnswer);
    setIsSubmitting(false);
  };

  const isCorrect = question.correct_answer && userAnswer === question.correct_answer;
  const isIncorrect = userAnswer && userAnswer !== question.correct_answer;

  return (
    <div className="bg-navy-800/50 border border-white/10 rounded-xl p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold ${question.difficulty === 'beginner' ? 'text-green-400' : question.difficulty === 'intermediate' ? 'text-yellow-400' : 'text-red-400'}`}>
            {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
          </span>
          <span className="text-xs font-medium text-gray-500">{question.question_type.toUpperCase()}</span>
        </div>
      </div>

      <h3 className="text-lg font-bold text-white mb-4">{question.question_text}</h3>

      {question.question_type === 'mcq' && question.options ? (
        <div className="space-y-3 mb-6">
          {question.options.map((option, index) => {
            const isSelected = userAnswer === option;
            const isCorrect = question.correct_answer === option && userAnswer !== undefined;
            const isWrong = userAnswer && userAnswer !== question.correct_answer && option === question.correct_answer;

            return (
              <button
                key={index}
                onClick={() => setUserAnswer(option)}
                className={`w-full text-left p-4 rounded-lg border transition-all cursor-pointer ${
                  userAnswer === option
                    ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                    : 'border-white/10 text-gray-300 hover:bg-white/5 hover:border-white/20'
                } ${isCorrect ? 'bg-green-500/20 border-green-500 text-green-400' : ''} ${isWrong ? 'bg-red-500/20 border-red-500 text-red-400' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    userAnswer === option ? 'bg-white text-blue-400' : 'bg-white/5 border border-white/20 text-gray-400'
                  }`}>
                    {String.fromCharCode(65 + index)}
                  </div>
                  <span className="text-sm font-medium text-gray-300">{option}</span>
                </div>
              </button>
            ))}
          </div>
        ) : question.question_type === 'coding' ? (
          <div className="space-y-3 mb-6">
            <textarea
              className="w-full min-h-[200px] px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="Write your code here..."
            />
          </div>
        ) : (
          <div className="space-y-3 mb-6">
            <textarea
              className="w-full min-h-[150px] px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="Type your answer here..."
            />
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !userAnswer && question.question_type !== 'voice'}
            className={`flex-1 py-4 rounded-xl font-semibold transition-all ${
              isSubmitting || !userAnswer && question.question_type !== 'voice'
                ? 'opacity-50 cursor-not-allowed'
                : 'bg-gradient-electric text-navy-900 hover:scale-[1.02]'
              }`}
            >
              {isSubmitting ? <span className="flex items-center gap-2"><svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M0 0h24v24" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="6"/><path d="M12 2a10 10 0 0110 10h5" stroke="currentColor" strokeWidth="2"/></svg> Submitting...</span> : 'Submit Answer'}
            </button>
          </div>
        </div>

        {showExplanation && question.ai_analysis && (
          <div className="mt-6 p-4 rounded-lg border border-white/10 bg-white/5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-bold text-blue-400 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> AI Analysis
              </span>
            </div>
            <div className="text-sm text-gray-300 whitespace-pre-line">
              {question.ai_analysis?.suggestions || question.ai_analysis?.feedback || question.ai_analysis.feedback}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

