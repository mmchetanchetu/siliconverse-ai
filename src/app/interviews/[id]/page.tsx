'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import {
  ChevronRight,
  CheckCircle,
  Loader2,
  TrendingUp,
  Target,
  Gauge,
  ArrowRight,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';

export default function InterviewPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [interview, setInterview] = useState<any>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/interviews/${params.id}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !json?.success) {
          throw new Error(json?.error?.message || `Failed to load interview (${res.status})`);
        }
        setInterview(json.data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err?.message || 'Failed to load interview');
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const questions: any[] = interview?.interview_questions || interview?.questions || [];
  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const isLast = currentIndex === totalQuestions - 1;
  const progress = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;
  const options: string[] = Array.isArray(currentQuestion?.options)
    ? currentQuestion.options.map((o: any) => (typeof o === 'string' ? o : o?.text ?? String(o)))
    : [];
  const isMcq = currentQuestion?.question_type === 'mcq' && options.length > 0;

  const submitAnswer = async () => {
    if (!currentQuestion) return;
    const answer = isMcq ? selectedOption : answerText;
    if (isMcq && !answer) {
      setSubmitError('Please select an option before submitting.');
      return;
    }
    if (!isMcq && !answer?.trim()) {
      setSubmitError('Please write an answer before submitting.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/interviews/${params.id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: currentQuestion.id, answer_text: answer }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || `Failed to submit answer (${res.status})`);
      }
      const result = json.data;

      setInterview((prev: any) => {
        if (!prev) return prev;
        if (result.interview) return result.interview;
        const list = prev.interview_questions || prev.questions || [];
        return {
          ...prev,
          interview_questions: list.map((q: any) =>
            q.id === currentQuestion.id
              ? { ...q, user_answer: result.user_answer, score: result.score, ai_analysis: result.ai_analysis }
              : q
          ),
        };
      });

      setAnswerText('');
      setSelectedOption(null);
      if (isLast) {
        if (result.interview) setInterview(result.interview);
        setShowResult(true);
      } else {
        setCurrentIndex((i) => i + 1);
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to submit answer');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="min-h-screen bg-navy-900 text-white">
        <Navigation />
        <Topbar />
        <div className="lg:pl-64 pt-6 pb-12 px-6">
          <GlassCard className="max-w-xl mx-auto p-10 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-400 mb-4" />
            <h1 className="text-2xl font-bold mb-2">Could not load interview</h1>
            <p className="text-gray-400 mb-6">{loadError}</p>
            <button
              type="button"
              onClick={() => router.push('/interviews')}
              className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl"
            >
              Back to Interviews
            </button>
          </GlassCard>
        </div>
      </div>
    );
  }

  if (!interview) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (totalQuestions === 0) {
    return (
      <div className="min-h-screen bg-navy-900 text-white">
        <Navigation />
        <Topbar />
        <div className="lg:pl-64 pt-6 pb-12 px-6">
          <GlassCard className="max-w-xl mx-auto p-10 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-yellow-400 mb-4" />
            <h1 className="text-2xl font-bold mb-2">No questions in this interview</h1>
            <button
              type="button"
              onClick={() => router.push('/interviews')}
              className="mt-4 px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl"
            >
              Back to Interviews
            </button>
          </GlassCard>
        </div>
      </div>
    );
  }

  if (showResult) {
    const metrics = [
      { label: 'Technical Accuracy', value: interview.technical_accuracy || 0, Icon: CheckCircle, color: 'text-green-400' },
      { label: 'Completeness', value: interview.completeness || 0, Icon: TrendingUp, color: 'text-blue-400' },
      { label: 'Confidence', value: interview.confidence || 0, Icon: Gauge, color: 'text-blue-400' },
      { label: 'Communication', value: interview.communication || 0, Icon: Target, color: 'text-blue-400' },
    ];

    return (
      <div className="min-h-screen bg-navy-900 text-white">
        <Navigation />
        <Topbar />
        <div className="lg:pl-64 pt-6 pb-12 px-6">
          <div className="max-w-3xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold mb-2">Interview Results</h1>
              <p className="text-gray-400">Your detailed performance breakdown.</p>
            </div>

            <GlassCard className="p-10 text-center mb-10">
              <div className="flex items-center justify-center gap-4 mb-4">
                <div className="text-6xl font-bold text-blue-400">{Math.round(interview.total_score ?? 0)}</div>
                <div className="text-xs font-medium text-gray-500">/ 100</div>
              </div>
              <p className="text-lg text-gray-300 mb-2">Interview completed.</p>
              <p className="text-sm text-gray-500">
                {totalQuestions} question{totalQuestions === 1 ? '' : 's'} answered
              </p>
            </GlassCard>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
              {metrics.map(({ label, value, Icon, color }) => (
                <GlassCard key={label} className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-5 h-5 ${color}`} />
                      <span className="font-medium text-white">{label}</span>
                    </div>
                    <span className={`text-2xl font-bold ${color}`}>{Math.round(value)}</span>
                  </div>
                  <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
                    />
                  </div>
                </GlassCard>
              ))}
            </div>

            <GlassCard className="p-6 mb-8">
              <h2 className="text-lg font-bold mb-4">Question Review</h2>
              <div className="space-y-3">
                {questions.map((q: any, i: number) => (
                  <div key={q.id || i} className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                    <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold shrink-0">
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm text-gray-200">{q.question_text}</div>
                      <div className="text-xs text-gray-500 mt-1">Your answer: {q.user_answer || '—'}</div>
                    </div>
                    <span className="text-sm font-bold text-blue-400">{Math.round(q.score ?? 0)}</span>
                  </div>
                ))}
              </div>
            </GlassCard>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => router.push('/interviews')}
                className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
              >
                <ArrowRight className="w-4 h-4" /> Take Another Interview
              </button>
              <button
                type="button"
                onClick={() => router.push('/roadmaps')}
                className="flex-1 py-4 border border-white/10 bg-navy-800/50 text-white font-bold rounded-xl hover:bg-white/5 transition-all flex items-center justify-center gap-2"
              >
                <ArrowRight className="w-4 h-4" /> View Roadmap
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-1">Mock Interview</h1>
              <p className="text-gray-400 text-sm">
                {interview.interview_type || 'mixed'} interview • {interview.experience_level || 'beginner'} level
                {interview.company ? ` • ${interview.company} style` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/interviews')}
              className="text-sm text-gray-400 hover:text-white underline"
            >
              Exit interview
            </button>
          </div>

          <div className="mb-8">
            <div className="flex items-center justify-between text-sm text-gray-400 mb-2">
              <span>
                Question {currentIndex + 1} of {totalQuestions}
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-electric rounded-full transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {currentQuestion && (
            <GlassCard className="p-8">
              <div className="flex flex-wrap items-center gap-2 mb-6">
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {String(currentQuestion.question_type || 'descriptive').replace('_', ' ')}
                </span>
                {currentQuestion.difficulty && (
                  <span className="text-xs font-bold px-2 py-1 rounded bg-white/5 text-gray-300 border border-white/10">
                    {currentQuestion.difficulty}
                  </span>
                )}
              </div>

              <h2 className="text-xl md:text-2xl font-bold mb-6 leading-snug">{currentQuestion.question_text}</h2>

              {isMcq ? (
                <div className="space-y-3 mb-6" role="radiogroup" aria-label="Answer options">
                  {options.map((option, idx) => {
                    const selected = selectedOption === option;
                    return (
                      <button
                        key={idx}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setSelectedOption(option);
                          setSubmitError(null);
                        }}
                        className={`w-full flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-blue-500 bg-blue-500/20 text-white'
                            : 'border-white/10 bg-white/5 text-gray-300 hover:bg-white/10 hover:border-white/20'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${
                            selected ? 'border-blue-400 bg-blue-500 text-navy-900' : 'border-white/20'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="text-sm md:text-base">{option}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mb-6">
                  <label htmlFor="interview-answer" className="block text-sm text-gray-400 mb-2">
                    Your answer
                  </label>
                  <textarea
                    id="interview-answer"
                    value={answerText}
                    onChange={(e) => {
                      setAnswerText(e.target.value);
                      setSubmitError(null);
                    }}
                    rows={6}
                    placeholder="Type your answer here..."
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none resize-y"
                  />
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" /> {submitError}
                </div>
              )}

              <button
                type="button"
                onClick={submitAnswer}
                disabled={submitting}
                className="w-full py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl text-lg hover:scale-[1.01] transition-all disabled:opacity-60 disabled:hover:scale-100 flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" /> Submitting...
                  </>
                ) : (
                  <>
                    {isLast ? 'Submit & Finish' : 'Submit Answer'} <ChevronRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </GlassCard>
          )}

          <div className="mt-6 flex items-center gap-2 text-xs text-gray-500">
            <MessageSquare className="w-4 h-4" />
            Answers are graded automatically. Descriptive answers receive AI feedback when available.
          </div>
        </div>
      </div>
    </div>
  );
}
