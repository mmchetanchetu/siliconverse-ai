'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';
import { Rocket, Donut } from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('learning');

  const domains = [
    { name: 'Design Verification', icon: '🔍', description: 'UVM, Assertions, Coverage, Formal' },
    { name: 'RTL Design', icon: '⚡', description: 'SystemVerilog, FSM, CDC' },
    { name: 'Physical Design', icon: '📐', description: 'Floorplanning, CTS, Routing, STA' },
    { name: 'Analog Layout', icon: '🔌', description: 'Matching, Common Centroid, Guard Rings' },
    { id: 'sta', name: 'STA', color: '#0ea5e9', icon: '⏱️', description: 'Timing Setup/Hold, Clock Uncertainty' },
    { id: 'dft', name: 'DFT', color: '#4ade80', icon: '🧪', description: 'Scan, ATPG, BIST, Boundary Scan' },
    { id: 'fpga', name: 'FPGA', color: '#38bdf8', icon: '🔧', description: 'Architecture, Synthesis, Implementation' },
    { id: 'embedded', name: 'Embedded Systems', color: '#4ade80', icon: '💻', description: 'ARM, RTOS, Bare Metal' },
    { id: 'architecture', name: 'Computer Architecture', color: '#0ea5e9', icon: '🏗️', description: 'Pipelining, Cache Coherency' },
    { id: 'soc', name: 'SoC Design', color: '#38bdf8', icon: '🔗', description: 'Interconnect, Power Management' },
    { id: 'lowpower', name: 'Low Power Verification', color: '#4ade80', icon: '🔋', description: 'UPF, CPF, Power Aware Verification' },
    { id: 'emulation', name: 'Emulation & Prototyping', color: '#0ea5e9', icon: '🖥️', description: 'Emulators, FPGA Prototyping' },
    { id: 'linux', name: 'Linux & Scripting', color: '#4ade80', icon: '🐧', description: 'Bash, Tcl, Perl, Build Systems' },
    { id: 'python', name: 'Python Automation', color: '#38bdf8', icon: '🐍', description: 'Regression, Data Analysis' },
    { id: 'ai-semiconductor', name: 'AI for Semiconductor', color: '#4ade80', icon: '🤖', description: 'ML for EDA, LLM for Chip Design' },
  ];

  const skillData = [
    { domain: 'Design Verification', score: 85 },
    { domain: 'RTL Design', score: 72 },
    { domain: 'Physical Design', score: 58 },
    { domain: 'STA', score: 45 },
    { domain: 'Analog Layout', score: 30 },
    { domain: 'DFT', score: 25 },
  ];

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Hero Section */}
          <div className="mb-12 text-center">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              SiliconVerse AI
            </h1>
            <p className="text-lg text-gray-300 mb-6">
              World-class VLSI learning and interview platform. Master Design Verification, RTL Design, Physical Design, Analog Layout, STA, DFT, FPGA, and more with AI-powered coaching and voice-based interviews.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => router.push('/learning-hub')}
                className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2"
              >
                <Rocket className="w-4 h-4 mr-2" />
                Start Learning
              </button>
              <button
                type="button"
                onClick={() => router.push('/design-verification')}
                className="px-6 py-3 border border-white/10 text-white font-bold rounded-lg hover:bg-white/5 hover:text-white transition-all"
              >
                <Donut className="w-4 h-4 mr-2" />
                View Documentation
              </button>
            </div>
          </div>
          <div className="mt-8 h-1 bg-white/5 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 rounded-full" style={{ width: '78%' }} />
          </div>
        </div>

        {/* Skill Radar Preview */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-white mb-4">Skill Overview</h2>
          <SkillRadar data={skillData} />
        </div>

        {/* Domains Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
          {domains.map((d) => (
            <div
              key={d.name}
              role="button"
              tabIndex={0}
              onClick={() => router.push('/learning-hub')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') router.push('/learning-hub'); }}
              className="p-4 rounded-lg border border-white/10 hover:border-blue-500/50 hover:bg-white/5 cursor-pointer transition-all group"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-400 bg-blue-500/10">
                  {d.icon}
                </div>
                <span className="text-sm font-medium text-white">{d.name}</span>
              </div>
              <div className="text-xs text-gray-500">{d.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

