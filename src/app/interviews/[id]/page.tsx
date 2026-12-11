'use client';

import { useState, useEffect, useCallback } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { ChevronRight, X, CheckCircle, Loader2, Timer, Mic, Bug, Play } from 'lucide.react';
import { Question, Interview } from '@/types';

export default function InterviewPage({ params }: { params: { id: string } }) {
  const [interview, setInterview] = useState<Interview | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);

  useEffect(() => {
    fetch(`/api/interviews/${params.id}`)
      .then((res) => res.json())
      .then((data) => setInterview(data))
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
      const data = await res.json();

      setInterview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          interview_questions: prev.interview_questions.map((q) =>
            q.id === currentQuestion!.id
              ? { ...q, user_answer: answerText, score: data.score, ai_analysis: data.ai_analysis }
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
    formData.append('question_id', currentQuestion!.id);

    setSubmitting(true);
    fetch(`/api/interviews/${params.id}/voice`, {
      method: 'POST',
      body: formData,
    })
      .then((res) => res.json())
      .then((data) => {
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
      .catch((err) => {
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
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-8 h-8 text-green-400" />
              </div>
              <h1 className="text-3xl font-bold text-white mb-4">Interview Complete!</h1>
              <p className="text-gray-400 mb-8">You've completed all questions.</p>
              <GlassCard className="p-8 text-center">
                <div className="text-4xl font-bold text-green-400 mb-4">Score: {interview.total_score}/100</h2>
                <p className="text-gray-400">Technical: {interview.technical_accuracy || 0}/100</p>
                <p className="text-gray-400">Completeness: {interview.completeness || 0}/100</p>
                <p className="text-gray-400">Confidence: {interview.confidence || 0}/100</p>
                <p className="text-gray-400">Communication: {interview.communication || 0}/100</p>
              </div>
              <button
                onClick={() => window.location.href = '/dashboard'}
                className="mt-8 px-8 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const q = currentQuestion;

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          {/* Progress */}
          <div className="mb-6">
            <div className="flex justify-between text-sm text-gray-400 mb-2">
              <span>Question {currentIndex + 1} of {totalQuestions}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-electric rounded-full" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {/* Question Card */}
          <GlassCard className="p-8 min-h-[500px]">
            <div className="flex items-start justify-between mb-6">
              <span className={`text-xs px-2 py-1 rounded font-medium ${
                q.question_type === 'mcq' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/20' :
                q.question_type === 'voice' ? 'bg-green-500/20 text-green-400 border border-green-500/20' :
                q.question_type === 'debugging' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/20' :
                'bg-white/10 text-gray-400 border border-white/10'
              }`}>
                {q.question_type?.toUpperCase()}
              </span>
              <span className="text-xs font-bold text-gray-300">
                {q.difficulty?.charAt(0).toUpperCase() + q.difficulty.slice(1)}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white mb-6 leading-relaxed">
              {q.question_text}
            </h2>

            {/* Question Type Rendering */}
            {q.question_type === 'mcq' && q.options && (
              <div className="space-y-3">
                {q.options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => submitAnswer(opt)}
                    className={`w-full text-left px-6 py-4 rounded-xl border transition-all text-left ${
                      q.user_answer === opt
                        ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                        : 'border-white/10 text-gray-300 hover:bg-white/5 hover:border-white/20'
                    }`}
                  >
                    {String.fromCharCode(65 + i)}. {opt}
                  </button>
                ))}
              </div>
            )}

            {q.question_type === 'voice' && (
              <div className="p-6 bg-white/5 rounded-xl border border-white/10">
                <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <Mic className="w-5 h-5 text-green-400" />
                  Voice Response
                </div>
                {voiceBlob ? (
                  <button
                    onClick={() => {
                      const formData = new FormData();
                      formData.append('audio', voiceBlob, 'answer.webm');
                      formData.append('question_id', q.id);
                      fetch(`/api/interviews/${params.id}/voice`, {
                        method: 'POST',
                        body: formData,
                      })
                        .then((res) => res.json())
                        .then((data) => {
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
                          setVoiceBlob(null);
                        })
                        .catch((err) => {
                          alert(err.message || 'Voice submission failed');
                        });
                    }
                    className="w-full py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5 mr-2" />
                    Submit Voice Recording
                  </button>
                ) : (
                  <button
                    onClick={() => setVoiceBlob(null)} // placeholder for voice recorder trigger
                    className="w-full py-4 border border-white/10 bg-navy-800/50 text-white font-bold rounded-xl hover:bg-white/5 transition-all flex items-center justify-center gap-2"
                  >
                    <Mic className="w-5 h-5 mr-2" />
                    Record Voice Answer
                  </button>
                )}
              </div>
            )}

            {!q.question_type.startsWith('voice') && q.question_type !== 'mcq' && (
              <div className="mt-4">
                <textarea
                  className="w-full min-h-[200px] px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                  placeholder="Type your answer here..."
                  onChange={(e) => {
                    // Store in local state or submit directly
                  }}
                />
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => submitAnswer((document.getElementsByTagName('textarea')[0] as HTMLTextAreaElement).value)}
                    disabled={submitting}
                    className={`flex-1 py-3 rounded-xl font-semibold transition-all ${
                      submitting ? 'opacity-50 cursor-not-allowed' : 'bg-gradient-electric text-navy-900 hover:scale-[1.02]'
                    }`}
                  >
                    {submitting ? 'Submitting...' : 'Submit Answer'}
                  </button>
                </div>
              </div>
            )}
          </GlassCard>

          {/* Navigation Controls */}
          <div className="mt-8 flex justify-between items-center">
            {currentIndex > 0 && (
              <button
                onClick={() => setCurrentIndex((i) => i - 1)}
                className="px-6 py-3 border border-white/10 bg-navy-800/50 text-gray-300 rounded-xl hover:bg-white/5 transition-all flex items-center gap-2"
              >
                <X className="w-4 h-4 mr-2" />
                Previous
              </button>
            )}
            {!isLast && (
              <button
                onClick={() => setCurrentIndex((i) => i + 1)}
                disabled={!currentQuestion?.user_answer && currentQuestion?.question_type !== 'voice'}
                className="px-8 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] transition-all flex items-center gap-2"
              >
                Next <ChevronRight className="w-4 h-4 ml-2" />
              </button>
            )}
            {isLast && (
              <button
                onClick={() => setCurrentIndex((i) => i + 1)}
                disabled={!currentQuestion?.user_answer && currentQuestion?.question_type !== 'voice'}
                className="px-8 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] transition-all flex items-center gap-2"
              >
                Finish <ChevronRight className="w-4 h-4 ml-2" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
