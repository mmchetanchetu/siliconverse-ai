'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Mic, Layers, Target, Play, Bug, Code2, Loader2, AlertCircle } from 'lucide-react';

const interviewTypes = [
  { id: 'mixed', label: 'Mixed Mode', icon: Layers, desc: 'Random mix' },
  { id: 'mcq', label: 'Multiple Choice', icon: Target, desc: 'Single/multiple answer' },
  { id: 'descriptive', label: 'Descriptive', icon: Play, desc: 'Written answers' },
  { id: 'voice', label: 'Voice Interview', icon: Mic, desc: 'Record (max 5 min)' },
  { id: 'debugging', label: 'Debugging', icon: Bug, desc: 'Logs & waveforms' },
  { id: 'architecture', label: 'Architecture', icon: Code2, desc: 'Design systems' },
  { id: 'coding', label: 'Coding', icon: Code2, desc: 'Write SV/Verilog/Python' },
];

const companies = [{ id: '', label: 'Custom' }, 'nvidia', 'intel', 'amd', 'qualcomm', 'synopsys', 'cadence', 'apple'];

const domains = [
  { id: 'design-verification', label: 'Design Verification' },
  { id: 'rtl-design', label: 'RTL Design' },
  { id: 'physical-design', label: 'Physical Design' },
  { id: 'analog-layout', label: 'Analog Layout' },
  { id: 'sta', label: 'STA' },
  { id: 'dft', label: 'DFT' },
  { id: 'fpga', label: 'FPGA' },
  { id: 'ai-semiconductor', label: 'AI for Semiconductor' },
];

const allTopics: Record<string, string[]> = {
  'design-verification': ['UVM', 'Assertions', 'Coverage', 'OOP', 'Formal', 'Low Power'],
  'rtl-design': ['FSM', 'CDC', 'Pipeline', 'Low Power'],
  'physical-design': ['Floorplanning', 'Placement', 'CTS', 'Routing', 'STA', 'Signoff'],
  'analog-layout': ['Matching', 'Common Centroid', 'Guard Rings', 'LVS', 'DRC'],
  sta: ['Setup/Hold', 'Clock Uncertainty', 'OCV', 'ECO'],
  dft: ['Scan', 'ATPG', 'BIST', 'Boundary Scan'],
  fpga: ['Architecture', 'Synthesis', 'Timing Closure'],
  'ai-semiconductor': ['ML for EDA', 'AI-Driven Verification', 'LLM for Chip Design'],
};

const experienceLevels = ['Beginner', 'Intermediate', 'Senior', 'Lead Engineer', 'Architect'];

export default function InterviewsPage() {
  const router = useRouter();
  const [domain, setDomain] = useState('design-verification');
  const [level, setLevel] = useState('Beginner');
  const [company, setCompany] = useState('');
  const [type, setType] = useState('mixed');
  const [topics, setTopics] = useState<string[]>([]);
  const [questionCount, setQuestionCount] = useState(10);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain, experience_level: level.toLowerCase(), company: company || null, interview_type: type, topics, question_count: questionCount }),
      });
      const json = await res.json().catch(() => null);
      const interview = json?.data;
      if (res.ok && json?.success && interview?.id) {
        router.push(`/interviews/${interview.id}`);
      } else {
        const msg = json?.error?.message || 'Failed to create interview';
        setError(msg);
        alert(msg);
      }
    } catch (err: any) {
      const msg = err?.message || 'Network error while creating interview';
      setError(msg);
      alert(msg);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Interview Preparation</h1>
          <GlassCard className="p-8">
            <div className="grid md:grid-cols-2 gap-6 mb-8">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Domain</label>
                <select value={domain} onChange={(e) => setDomain(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none">
                  {domains.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Experience Level</label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none">
                  {experienceLevels.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Company Style</label>
                <select value={company} onChange={(e) => setCompany(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none">
                  {companies.map((c) => {
                    const value = typeof c === 'string' ? c : c.id;
                    const label = typeof c === 'string' ? c : c.label;
                    return <option key={value} value={value}>{label}</option>;
                  })}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Interview Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none">
                  {interviewTypes.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <div className="mb-6">
              <label className="block text-sm text-gray-400 mb-2">Topics</label>
              <div className="flex flex-wrap gap-2">
                {(allTopics[domain] || []).map((t) => {
                  const selected = topics.includes(t);
                  return (
                    <button key={t} onClick={() => setTopics(selected ? topics.filter((x) => x !== t) : [...topics, t])} className={`px-3 py-1.5 rounded text-sm font-medium transition-all ${selected ? 'bg-blue-500 text-navy-900' : 'bg-white/10 text-gray-300 border border-white/10 hover:bg-white/20'}`}>{t}</button>
                  );
                })}
              </div>
            </div>
            <div className="mb-8">
              <label className="block text-sm text-gray-400 mb-2">Questions</label>
              <input type="number" value={questionCount} onChange={(e) => setQuestionCount(Math.min(Math.max(parseInt(e.target.value) || 1, 1), 30))} className="w-20 px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            {error && (
              <div role="alert" className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" /> {error}
              </div>
            )}
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="w-full py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl text-lg hover:scale-[1.02] transition-all shadow-lg shadow-blue-500/25 disabled:opacity-60 disabled:hover:scale-100 flex items-center justify-center gap-2"
            >
              {creating && <Loader2 className="w-5 h-5 animate-spin" />}
              {creating ? 'Creating Interview...' : 'Start Interview'}
            </button>
          </GlassCard>
          <div className="grid md:grid-cols-4 gap-4">
            {interviewTypes.map((t) => {
              const Icon = t.icon;
              return (
                <GlassCard key={t.id} className="p-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center mb-3 text-blue-400"><Icon className="w-5 h-5" /></div>
                  <h4 className="font-semibold mb-1">{t.label}</h4>
                  <p className="text-xs text-gray-400">{t.desc}</p>
                </GlassCard>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

