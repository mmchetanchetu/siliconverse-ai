'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { ChevronRight, X, CheckCircle, Loader2, TrendingUp, Target, ArrowRight, Gauge } from 'lucide-react';

export default function InterviewPage({ params }: { params: { id: string } }) {
  const [interview, setInterview] = useState<any>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [voiceBlob, setVoiceBlob] = useState<any>(null);
  const [answerText, setAnswerText] = useState('');

  useEffect(() => {
    fetch(`/api/interviews/${params.id}`)
      .then((res) => res.json())
      .then((data) => setInterview(data.data ?? data))
      .catch(console.error);
  }, [params.id]);

  const currentQuestion = interview?.interview_questions?.[currentIndex];
  const totalQuestions = interview?.interview_questions?.length || 0;
  const isLast = currentIndex === totalQuestions - 1;
  const progress = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  const submitAnswer = async (answerText: string | null) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/interviews/${params.id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: currentQuestion!.id, answer_text: answerText }),
      });
      const payload = await res.json();
      const result = payload.data ?? payload;

      setInterview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          interview_questions: prev.interview_questions.map((q) =>
            q.id === currentQuestion!.id
              ? { ...q, user_answer: answerText, score: result.score, ai_analysis: result.ai_analysis }
              : q
          ),
        };
      });

      if (isLast) {
        setShowResult(true);
      } else {
        setCurrentIndex((i) => i + 1);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to submit answer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoiceSubmit = (blob: Blob) => {
    setVoiceBlob(blob);
    const formData = new FormData();
    formData.append('audio', blob, 'answer.webm');
    formData.append('question_id', currentQuestion.id);

    setSubmitting(true);
    fetch(`/api/interviews/${params.id}/voice`, {
      method: 'POST',
      body: formData,
    })
      .then((res) => res.json())
      .then((payload) => {
        const data = payload.data ?? payload;
        setInterview((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            interview_questions: prev.interview_questions.map((q) =>
              q.id === currentQuestion!.id
                ? { ...q, user_answer: data.transcript, score: data.score, ai_analysis: data.ai_analysis }
                : q
            ),
          };
        });

        if (isLast) {
          setShowResult(true);
        } else {
          setCurrentIndex((i) => i + 1);
        }
      })
      .catch((err: any) => {
        alert(err.message || 'Voice submission failed');
      })
      .finally(() => setSubmitting(false));
    setVoiceBlob(null);
  };

  if (!interview) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (showResult) {
    return (
      <div className="min-h-screen bg-navy-900 text-white">
        <Navigation />
        <Topbar />
        <div className="lg:pl-64 pt-6 pb-12 px-6">
          <div className="max-w-3xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
              <div>
                <h1 className="text-3xl font-bold mb-2">Interview Results</h1>
                <p className="text-gray-400">Your detailed performance breakdown.</p>
              </div>
            </div>
          </div>

          <GlassCard className="p-10 text-center mb-10">
            <div className="flex items-center justify-center gap-4 mb-6">
              <div className="text-6xl font-bold text-blue-400">{interview.total_score}</div>
              <div className="text-xs font-medium text-gray-500">/ 100</div>
            </div>
            <p className="text-lg text-gray-300 mb-4">Interview completed.</p>
          </GlassCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  <span className="font-medium text-white">Technical Accuracy</span>
                </div>
                <span className="text-2xl font-bold text-green-400">{interview.technical_accuracy || 0}</span>
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.technical_accuracy || 0}%` }} />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-400" />
                  <span className="font-medium text-white">Completeness</span>
                </div>
                <span className="text-2xl font-bold text-blue-400">{interview.completeness || 0}</span>
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.completeness || 0}%` }} />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Gauge className="w-5 h-5 text-blue-400" />
                  <span className="font-medium text-white">Confidence</span>
                </div>
                <span className="text-2xl font-bold text-blue-400">{interview.confidence || 0}</span>
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.confidence || 0}%` }} />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-blue-400" />
                  <span className="font-medium text-white">Communication</span>
                </div>
                <span className="text-2xl font-bold text-blue-400">{interview.communication || 0}</span>
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.communication || 0}%` }} />
              </div>
            </GlassCard>
          </div>

          <div className="mt-8 flex gap-3">
            <button className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2">
              <ArrowRight className="w-4 h-4 mr-2" /> Take Another Interview
            </button>
            <button className="flex-1 py-4 border border-white/10 bg-navy-800/50 text-white font-bold rounded-xl hover:bg-white/5 transition-all flex items-center justify-center gap-2">
              <ArrowRight className="w-4 h-4 mr-2" />
              View Roadmap
            </button>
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
          {/* Progress */}
          <div className="mb-6">
            <div className="flex justify-between text-sm text-gray-400 mb-2">
              <span>Question {currentIndex + 1} of {totalQuestions}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-electric rounded-full" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <GlassCard className="p-8 min-h-[500px]">
            <h2 className="text-2xl font-bold mb-6 leading-relaxed">{currentQuestion?.question_text}</h2>

            {currentQuestion?.question_type === 'mcq' && currentQuestion?.options ? (
              <div className="space-y-3">
                {currentQuestion.options.map((option: string, index: number) => (
                  <button
                    key={index}
                    onClick={() => submitAnswer(option)}
                    disabled={submitting}
                    className="w-full text-left px-6 py-4 rounded-xl border border-white/10 text-gray-300 hover:bg-white/5 hover:border-white/20 transition-all"
                  >
                    {String.fromCharCode(65 + index)}. {option}
                  </button>
                ))}
              </div>
            ) : currentQuestion?.question_type === 'voice' ? (
              <VoiceRecorder
                onSubmit={async (audioUrl) => {
                  const blob = await (await fetch(audioUrl)).blob();
                  handleVoiceSubmit(blob);
                }}
              />
            ) : (
              <div className="space-y-4">
                <textarea
                  className="w-full min-h-[200px] px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                  placeholder="Type your answer..."
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                />
                <button
                  onClick={() => submitAnswer(answerText)}
                  disabled={submitting || !answerText.trim()}
                  className={`w-full py-3 rounded-xl font-semibold transition-all ${
                    submitting || !answerText.trim()
                      ? 'opacity-50 cursor-not-allowed bg-white/10 text-gray-400'
                      : 'bg-gradient-electric text-navy-900 hover:scale-[1.02]'
                  }`}
                >
                  {submitting ? 'Submitting...' : 'Submit Answer'}
                </button>
              </div>
            )}
          </GlassCard>

          <div className="mt-6 flex justify-between">
            {currentIndex > 0 && (
              <button
                onClick={() => setCurrentIndex((i) => i - 1)}
                className="px-6 py-3 border border-white/10 bg-navy-800/50 text-gray-300 rounded-xl hover:bg-white/5 flex items-center"
              >
                <ChevronRight className="w-4 h-4 mr-2 rotate-180" /> Previous
              </button>
            )}
            {!isLast && (
              <button
                onClick={() => setCurrentIndex((i) => i + 1)}
                className="px-8 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center"
              >
                Next <ChevronRight className="w-4 h-4 ml-2" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}