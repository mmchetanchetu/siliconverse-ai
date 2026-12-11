'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { ChevronRight, X, CheckCircle, Loader2 } from 'lucide.react';

export default function InterviewPage({ params }: { params: { id: string } }) {
  const [interview, setInterview] = useState<any>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    fetch(`/api/interviews/${params.id}`)
      .then((res) => res.json())
      .then(setInterview)
      .catch(console.error);
  }, [params.id]);

  const currentQuestion = interview?.interviewQuestions?.[currentIndex];
  const totalQuestions = interview?.interview_questions?.length || 0;
  const isLast = currentIndex === totalQuestions - 1;

  async function submitAnswer(answer: string | null, options_selected?: string[]) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/interviews/${params.id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: currentQuestion!.id, answer_text: answer, options_selected }),
      });
      const data = await res.json();

      setInterview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          interview_questions: prev.interview_questions.map((q: any) =>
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

  const currentQuestionData = currentQuestion;
  const total = interview?.interview_questions?.length || 0;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const progress = totalQuestions > 0 ? Math.round(((currentIndex + 1) / totalQuestions) * 100) : 0;

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-3xl mx-auto">
          {showResult ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-10 h-10 text-green-400" />
              </div>
              <h1 className="text-3xl font-bold mb-4">Interview Complete!</h1>
              <p className="text-gray-400 mb-8">You've finished all questions.</p>
              <GlassCard className="p-8 text-center">
                <div className="text-4xl font-bold text-blue-400 mb-2">{interview.total_score}/100</div>
                <div className="text-sm text-gray-400">Overall Score</div>
              </div>
              <div className="grid grid-cols-2 gap-6 mt-6">
                <GlassCard className="p-6">
                  <h4 className="font-medium text-gray-300 mb-2">Technical Accuracy</h3>
                  <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.technical_accuracy || 0}%` }} />
                  </div>
                  <div className="text-right text-sm text-gray-300 mt-1">{interview.technical_accuracy || 0}/100</div>
                </div>
              </GlassCard>
              <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-blue-400" />
                    <span className="font-medium text-white">Completeness</span>
                  </div>
                  <span className="text-2xl font-bold text-blue-400">{interview.completeness || 0}</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.completeness || 0}%` }} />
                </div>
              </div>
              <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Confidence className="w-4 h-4 text-blue-400" />
                    <span className="font-medium text-white">Confidence</span>
                  </div>
                  <span className="text-2xl font-bold text-blue-400">{interview.confidence || 0}</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.confidence || 0}%` }} />
                </div>
              </div>
              <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <span className="font-medium text-white">Communication</span>
                  </div>
                  <span className="text-2xl font-bold text-blue-400">{interview.communication || 0}</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${interview.communication || 0}%` }} />
                </div>
              </div>
            </GlassCard>
          </div>

          <div className="mt-8 flex gap-3">
            <button className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2">
              <ArrowRight className="w-4 h-4 mr-2" />
              Take Another Interview
            </button>
            <button className="flex-1 py-4 border border-white/10 bg-navy-800/50 text-white font-bold rounded-xl hover:bg-white/5 transition-all flex items-center justify-center gap-2">
              <ArrowRight className="w-4 h-4 mr-2" />
              View Roadmap
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default InterviewPage;