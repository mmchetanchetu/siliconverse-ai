'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { ChevronRight, X, CheckCircle, Loader2 } from 'lucide-react';

export default function InterviewPage({ params }: { params: { id: string } }) {
  const [interview, setInterview] = useState<any>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    fetch(`/api/interviews/${params.id}`, { cache: 'no-store' }).then(r => r.json()).then(setInterview);
  }, [params.id]);

  const q = interview?.questions?.[currentIndex];
  const total = interview?.questions?.length || 0;
  const isLast = currentIndex === total - 1;

  async function submit(answer: string | null, options?: string[]) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/interviews/${params.id}/answers`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: q.id, answer_text: answer, options_selected: options }),
      });
      const data = await res.json();
      setInterview(prev => ({ ...prev, questions: prev.questions.map((qi: any) => qi.id === q.id ? { ...qi, userAnswer: answer, score: data.score, aiAnalysis: data.aiAnalysis } : qi) }));
      if (isLast) setShowResult(true); else setCurrentIndex(i => i + 1);
    } catch (e: any) { alert(e.message); } finally { setSubmitting(false); }
  }

  if (!interview) return <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-3xl mx-auto">
          {showResult ? (
            <div className="text-center py-12"><div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6"><CheckCircle className="w-10 h-10 text-green-400" /></div><h1 className="text-3xl font-bold mb-4">Interview Complete!</h1><p className="text-gray-400 mb-8">View your results below.</p><GlassCard className="p-8 text-center"><div className="text-4xl font-bold text-blue-400 mb-2">Score Coming Soon</div><p className="text-gray-400">Visit /interviews/{params.id}/result for details.</p></GlassCard><button onClick={() => window.location.href = '/dashboard'} className="mt-8 px-8 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all">Back to Dashboard</button></div>
          ) : (
            <>
              <div className="mb-6"><div className="flex justify-between text-sm text-gray-400 mb-2"><span>Question {currentIndex + 1} of {total}</span><span>{Math.round(((currentIndex + 1) / total) * 100)}%</span></div><div className="w-full h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-gradient-electric rounded-full" style={{ width: `${((currentIndex + 1) / total) * 100}%` }} /></div></div>
              <GlassCard className="p-8 min-h-[500px]">
                <h2 className="text-2xl font-bold mb-6 leading-relaxed">{q?.questionText}</h2>
                {q?.questionType === 'mcq' && q?.options ? (
                  <div className="space-y-3">{q.options.map((opt: string, i: number) => (
                    <button key={i} onClick={() => submit(opt)} className={`w-full text-left px-6 py-4 rounded-xl border transition-all text-left ${q.userAnswer === opt ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'border-white/10 text-gray-300 hover:bg-white/5'}`}>{String.fromCharCode(65 + i)}. {opt}</button>
                  ))}</div>
                ) : q?.questionType === 'voice' ? (
                  <div className="p-4 bg-navy-800/50 rounded-xl border border-white/10"><p className="text-gray-400 mb-4">Voice Interview (max 5 min)</p><input type="file" accept="audio/*" className="mb-4" /><button onClick={() => submit('')} className="px-6 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl">Submit Recording</button></div>
                ) : (
                  <div className="space-y-4"><textarea className="w-full min-h-[200px] px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Type your answer..." /><div className="flex gap-3"><button onClick={() => submit('')} disabled={submitting} className={`flex-1 py-3 rounded-xl font-semibold transition-all ${submitting ? 'opacity-50 cursor-not-allowed' : 'bg-gradient-electric text-navy-900'}`}>{submitting ? 'Submitting...' : 'Submit Answer'}</button></div></div>
                )}
              </GlassCard>
              <div className="mt-6 flex justify-between">
                {currentIndex > 0 && <button onClick={() => setCurrentIndex(i => i - 1)} className="px-6 py-3 border border-white/10 bg-navy-800/50 text-gray-300 rounded-xl hover:bg-white/5"><X className="w-4 h-4 mr-2" /> Previous</button>}
                {!isLast && <button onClick={() => setCurrentIndex(i => i + 1)} disabled={!q?.userAnswer && q?.questionType !== 'voice'} className="px-8 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl disabled:opacity-50 hover:scale-[1.02] transition-all">Next <ChevronRight className="w-4 h-4 ml-2" /></button>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
