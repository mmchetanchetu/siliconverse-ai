'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import Link from 'next/link';

const domains = [
  { id: 'design-verification', name: 'Design Verification' },
  { id: 'rtl-design', name: 'RTL Design' },
  { id: 'physical-design', name: 'Physical Design' },
  { id: 'analog-layout', name: 'Analog Layout' },
  { id: 'sta', name: 'STA' },
  { id: 'dft', name: 'DFT' },
  { id: 'fpga', name: 'FPGA' },
  { id: 'ai-semiconductor', name: 'AI for Semiconductor' },
];

const experienceLevels = ['Beginner', 'Intermediate', 'Senior', 'Lead Engineer', 'Architect'];

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [experience, setExperience] = useState('Beginner');
  const [goals, setGoals] = useState('');

  const toggleDomain = (id: string) => setSelectedDomains((prev) => prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]);

  return (
    <div className="min-h-screen bg-navy-900 text-white py-12 px-6">
      <div className="max-w-2xl mx-auto">
        <nav className="flex items-center gap-2 mb-12">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center gap-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${step >= n ? 'bg-blue-500 text-navy-900' : 'bg-navy-800 border border-white/10 text-gray-400'}`}>{n}</div>
              {n < 3 && <div className="w-8 h-[1px] bg-white/10"></div>}
            </div>
          ))}
        </nav>

        {step === 1 && (
          <div className="animate-fade-in">
            <h2 className="text-3xl font-bold mb-2">What do you want to learn?</h2>
            <p className="text-gray-400 mb-10">Select one or more domains.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {domains.map((d) => (
                <button key={d.id} onClick={() => toggleDomain(d.id)} className={`p-4 rounded-xl border transition-all ${selectedDomains.includes(d.id) ? 'border-blue-500 bg-blue-500/10 text-blue-400' : 'border-white/10 bg-navy-800/50 hover:border-white/30'}`}>{d.name}</button>
              ))}
            </div>
            <div className="mt-8 flex justify-end">
              <button onClick={() => setStep(2)} disabled={selectedDomains.length === 0} className="px-8 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] transition-all">Continue</button>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="animate-fade-in">
            <h2 className="text-3xl font-bold mb-2">Your experience level</h2>
            <p className="text-gray-400 mb-10">This helps us tailor your roadmap.</p>
            <div className="grid grid-cols-3 gap-3 mb-10">
              {experienceLevels.map((l) => (
                <button key={l} onClick={() => setExperience(l)} className={`p-4 rounded-xl border transition-all ${experience === l ? 'border-blue-500 bg-blue-500/10 text-blue-400' : 'border-white/10 bg-navy-800/50 hover:border-white/30'}`}>{l}</button>
              ))}
            </div>
            <div className="flex justify-between">
              <button onClick={() => setStep(1)} className="text-gray-400 hover:text-white">Back</button>
              <button onClick={() => setStep(3)} className="px-8 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl hover:scale-[1.02] transition-all">Continue</button>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="animate-fade-in">
            <h2 className="text-3xl font-bold mb-2">Career goals</h2>
            <p className="text-gray-400 mb-6">What role are you preparing for?</p>
            <textarea className="w-full min-h-[120px] rounded-xl border border-white/10 bg-navy-800/50 p-4 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all" placeholder="e.g., DV Engineer at NVIDIA, ASIC Design Engineer..." value={goals} onChange={(e) => setGoals(e.target.value)} />
            <div className="mt-8 flex justify-between">
              <button onClick={() => setStep(2)} className="text-gray-400 hover:text-white">Back</button>
              <Link href="/dashboard" className="px-8 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl hover:scale-[1.02] transition-all">Create My Roadmap</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
