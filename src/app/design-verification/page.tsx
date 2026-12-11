'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import {
  Code2, Play, GraduationCap, Target, TrendingUp, AlertTriangle,
  Code, FileCode, Terminal, Laptop, Chip, Mic, Award, CheckCircle,
} from 'lucide-react';
import {
  COMPANY_DV_PROFILES,
  DV_ROADMAPS,
  DV_INTERVIEW_TOPICS,
  DV_TRICK_QUESTIONS,
  DV_PROJECTS,
  COMPANY_COMPARISON,
} from '@/lib/dv-domain';

export default function DesignVerificationPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'companies' | 'roadmap' | 'interview-prep' | 'projects'>('overview');

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <Chip className="w-6 h-5 text-blue-400" />
              <h1 className="text-3xl font-bold text-white">Design Verification</h2>
            </div>
            <p className="text-gray-400">
              Master Design Verification with SystemVerilog, UVM, assertions, coverage,
              and formal verification. Company-specific interview prep for NVIDIA, Intel,
              AMD, Qualcomm, Apple, Broadcom, MediaTek, Synopsys, and Cadence.
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="flex gap-2 mb-8">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'companies', label: 'Company Prep' },
              { id: 'roadmap', label: 'Roadmap' },
              { id: 'interview-prep', label: 'Interview Prep' },
              { id: 'projects', label: 'Projects' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-blue-500 text-navy-900'
                    : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-transparent'
                  } border`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* UVM Overview */}
              <GlassCard className="p-6">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
                    <Code2 className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-white mb-1">UVM (Universal Verification Methodology)</h3>
                </div>
                <p className="text-sm text-gray-400 mb-4">
                  Industry-standard verification methodology for SystemVerilog. Learn UVM phases,
                  components, sequences, drivers, monitors, and scoreboards.
                </p>
                <ul className="space-y-2 text-sm text-gray-300">
                  <li>UVM Phases</li>
                  <li>UVM Sequencer & Driver</li>
                  <li>UVM Monitor & Scoreboard</li>
                  <li>UVM Register Model (RAL)</li>
                  <li>UVM Factory & Factory Override</li>
                </ul>
              </GlassCard>

              {/* Assertions */}
              <GlassCard className="p-6">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center text-green-400">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-white mb-1">SystemVerilog Assertions (SVA)</h3>
                </div>
                <p className="text-sm text-gray-400 mb-4">
                  Formal property verification for RTL. Catch bugs early with assertions
                  that check design behavior during simulation.
                </p>
                <ul className="space-y-2 text-sm text-gray-300">
                  <li>Immediate & Concurrent Assertions</li>
                  <li>Implication Operators</li>
                  <li>Clocking Events</li>
                  <li>Covergroups & Functional Coverage</li>
                </ul>
              </GlassCard>

              {/* Coverage */}
              <GlassCard className="p-6">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400">
                    <Target className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-white mb-1">Functional Coverage</h3>
                </div>
                <p className="text-sm text-gray-400 mb-4">
                  Measure how thoroughly your design has been tested. Track coverage closure
                  and identify untested scenarios.
                </p>
                <ul className="space-y-2 text-sm text-gray-300">
                  <li>Code Coverage</li>
                  <li>Functional Coverage</li>
                  <li>Covergroups & Coverpoints</li>
                  <li>Cross Coverage</li>
                </ul>
              </GlassCard>
            </div>
          )}

          {/* Companies Tab */}
          {activeTab === 'companies' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {Object.entries(COMPANY_DV_PROFILES).map(([key, company]) => (
                <GlassCard key={key} className="p-6 hover:border-blue-500/50 transition-all cursor-pointer group">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-xl text-white mb-1">{company.name}</h3>
                      <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">{company.focus.split(',')[0]}</span>
                    </div>
                    <div className="text-xs font-bold text-navy-900 bg-white/20 px-2 py-1 rounded">{company.difficulty || 'Intermediate'}</div>
                  </div>
                  <p className="text-sm text-gray-400 mb-3">{company.focus}</p>
                  <div className="space-y-2 mb-4">
                    {company.keySkills.slice(0, 4).map((skill) => (
                      <span key={skill} className="px-2 py-1 rounded bg-white/10 text-blue-400 text-xs border border-blue-500/20">
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-500 uppercase">Tricky Topics:</span>
                    <div className="flex gap-1">
                      {company.trickyTopics.slice(0, 3).map((t) => (
                        <span key={t} className="text-xs text-gray-300">• {t}</span>
                      ))}
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}

          {/* Roadmap Tab */}
          {activeTab === 'roadmap' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {Object.entries(DV_ROADMAPS).map(([key, roadmap]) => (
                <GlassCard key={key} className="p-6 hover:border-blue-500/50 transition-all cursor-pointer">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-white mb-1">{roadmap.title}</h3>
                      <p className="text-sm text-gray-400">{roadmap.description}</p>
                    </div>
                    <span className="text-xs px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {roadmap.totalWeeks} weeks
                    </span>
                  </div>
                  <div className="space-y-3 text-sm text-gray-300">
                    {roadmap.modules.map((m) => (
                      <div key={m.slug || m.name} className="flex items-start gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500 mt-0.5" />
                        <span>{m.name}</span>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}

          {/* Interview Prep Tab */}
          {activeTab === 'interview-prep' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {[
                { level: 'beginner', title: 'Beginner', color: 'text-green-400' },
                { level: 'intermediate', title: 'Intermediate', color: 'text-yellow-400' },
                { level: 'advanced', title: 'Advanced', color: 'text-red-400' },
              ].map((level) => {
                const questions = DV_INTERVIEW_TOPICS[level.level as keyof typeof DV_INTERVIEW_TOPICS];
                return (
                  <GlassCard key={level.level} className="p-6 hover:border-blue-500/50 transition-all cursor-pointer">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="font-bold text-white mb-1">{level.title} Level</h3>
                        <span className={`text-xs font-bold text-green-400 bg-green-500/10 px-2 py-1 rounded`}>
                          {level.title}
                        </span>
                      </div>
                    </div>
                    <ul className="space-y-2 text-sm text-gray-300">
                      {questions.questions.map((q, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-xs font-bold text-blue-400 mt-0.5">Q{i + 1}</span>
                          <span className="text-sm">{q}</span>
                        </li>
                      ))}
                    </ul>
                  </GlassCard>
                ))}
              )}
            </div>
          )}

          {/* Projects Tab */}
          {activeTab === 'projects' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {DV_PROJECTS.map((project) => (
                <GlassCard key={project.id} className="p-6 hover:border-blue-500/50 transition-all cursor-pointer">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-white mb-1">{project.title}</h3>
                      <span className={`text-xs font-bold ${project.difficulty === 'beginner' ? 'text-green-400' : project.difficulty === 'intermediate' ? 'text-yellow-400' : 'text-red-400'}`}>
                        {project.difficulty}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-1 rounded border border-blue-500/20">
                      {project.duration}
                    </span>
                  </div>
                  <p className="text-sm text-gray-400 mb-4">{project.description}</p>
                  <h4 className="text-sm font-bold text-white mb-2">Deliverables</h4>
                  <ul className="space-y-1 text-sm text-gray-300 mb-4">
                    {project.deliverables.map((d) => (
                      <li key={d} className="flex items-start gap-2">
                        <span className="text-xs text-green-400 mt-0.5">✓</span>
                        {d}
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-start gap-2">
                    <span className="text-xs font-bold text-gray-500 uppercase">Prerequisites:</span>
                    <div className="flex gap-1">
                      {project.prerequisites.map((p) => (
                        <span key={p} className="text-xs text-gray-300" key={p}>{p}</span>
                      ))}
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
