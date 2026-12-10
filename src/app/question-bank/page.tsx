'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search } from 'lucide-react';

export default function QuestionBankPage() {
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/questions?limit=50', { cache: 'no-store' }).then(r => r.json()).then(d => { setQuestions(d || []); setLoading(false); });
  }, []);

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div><h1 className="text-3xl font-bold mb-2">Question Bank</h1><p className="text-gray-400">Search and practice VLSI interview questions.</p></div>
            <div className="relative w-full md:w-80"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" /><input type="text" placeholder="Search questions..." className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none" /></div>
          </div>
          <div className="space-y-4">
            {loading ? <div className="text-center py-20 text-gray-500">Loading...</div> : questions.length === 0 ? <div className="text-center py-20 text-gray-400">No questions found.</div> : questions.map((q) => (
              <GlassCard key={q.id} className="p-6 hover:border-blue-500/50 transition-all group">
                <div className="flex items-start justify-between mb-4"><span className="text-xs px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20">{q.questionType}</span><span className="text-xs px-2 py-1 rounded bg-white/10 text-gray-400 border border-white/10">{q.difficulty}</span></div>
                <h3 className="font-semibold text-lg mb-3">{q.questionText}</h3>
                {q.options && <div className="space-y-2 mb-4">{q.options.map((opt: string, i: number) => <div key={i} className="flex items-center gap-3 text-sm text-gray-300"><span className="w-5 h-5 rounded-full border border-white/20 flex items-center justify-center text-xs font-bold">{String.fromCharCode(65 + i)}</span>{opt}</div>)}</div>}
                <div className="text-xs text-gray-500">{q.domain?.name || 'VLSI'} • {q.topic?.name || ''}</div>
              </GlassCard>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
