'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';
import { Activity, Flame, Target, TrendingUp, AlertTriangle, Rocket } from 'lucide-react';

export default function AnalyticsPage() {
  const skillData = [
    { domain: 'Design Verification', score: 85 },
    { domain: 'RTL Design', score: 72 },
    { domain: 'Physical Design', score: 58 },
    { domain: 'STA', score: 45 },
    { domain: 'Analog', score: 30 },
    { domain: 'DFT', score: 25 },
  ];

  const recentInterviews = [
    { id: '1', company: 'NVIDIA', domain: 'Design Verification', score: 87, date: '2 days ago' },
    { id: '2', company: 'Intel', domain: 'RTL Design', score: 76, date: '1 week ago' },
    { id: '3', company: 'AMD', domain: 'Physical Design', score: 64, date: '2 weeks ago' },
    { id: '4', company: 'Qualcomm', domain: 'Analog Layout', score: 58, date: '3 weeks ago' },
  ];

  const weakAreas = [
    { domain: 'Formal Verification', currentScore: 32, targetScore: 80, recommendation: 'Study UVM formal verification methodology and complete 3 UVM formal practice interviews' },
    { domain: 'STA', currentScore: 45, targetScore: 75, recommendation: 'Complete STA timing analysis course and complete 5 timing closure exercises' },
    { domain: 'DFT', currentScore: 25, targetScore: 60, recommendation: 'Complete DFT fundamentals course and complete 2 scan chain design exercises' },
  ];

  const recommendations = [
    'Complete UVM verification roadmap to improve DV skills from 85% to 90%+',
    'Take 3 more STA mock interviews to improve timing analysis skills',
    'Complete Analog Layout common centroid module to improve matching skills',
  ];

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Progress Analytics</h1>
              <p className="text-gray-400">
                Track your learning progress, identify weak areas, and get AI-powered recommendations to improve your VLSI skills.
              </p>
            </div>
            <div className="flex gap-3">
              <button className="px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
                <TrendingUp className="w-4 h-4 mr-2" />
                Export Report
              </button>
              <button className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2">
                <Rocket className="w-4 h-4 mr-2" />
                Get AI Recommendations
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Overall Skill Score</div>
                  <div className="text-2xl font-bold text-white">78%</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Top Domain</div>
                  <div className="text-2xl font-bold text-white">Design Verification</div>
                </div>
                <Target className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Weakest Domain</div>
                  <div className="text-2xl font-bold text-white">DFT</div>
                </div>
                <AlertTriangle className="w-6 h-6 text-red-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Learning Streak</div>
                  <div className="text-2xl font-bold text-white">14 days</div>
                </div>
                <Flame className="w-6 h-6 text-orange-400" />
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <GlassCard className="lg:col-span-2 p-6">
              <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-400" />
                Skill Radar
              </h3>
              <div className="h-[300px]">
                <SkillRadar data={skillData} />
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-2 p-6">
              <h3 className="font-bold text-white mb-6 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                Weak Areas
              </h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                  <div className="flex-1">
                    <div className="font-medium text-white">Formal Verification</div>
                    <div className="text-xs text-gray-400"></div>
                  </div>
                  <span className="text-xs font-bold">32</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-1">
                  <div className="h-full bg-red-500/30 rounded-full" />
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                  <div className="flex-1">
                    <div className="font-medium text-white">STA</div>
                    <div className="text-xs text-gray-400"></div>
                  </div>
                  <span className="text-xs font-bold">45</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-1">
                  <div className="h-full bg-red-500/30 rounded-full" />
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                  <div className="flex-1">
                    <div className="font-medium text-white">DFT</div>
                    <div className="text-xs text-gray-400"></div>
                  </div>
                  <span className="text-xs font-bold">25</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-1">
                  <div className="h-full bg-red-500/30 rounded-full" />
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <h3 className="font-bold text-white mb-6 flex items-center gap-2">
                <Rocket className="w-5 h-5 text-blue-400" />
                AI Recommendations
              </h3>
              <div className="space-y-3">
                {recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                    <span className="text-xs font-bold text-blue-400 mt-0.5">💡</span>
                    <div className="flex-1 text-sm text-gray-300">{rec}</div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}

function getGapColor(score: number) {
  if (score >= 80) return 'text-red-400 bg-red-500/10 border-red-500/20';
  if (score >= 60) return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
  return 'text-green-400 bg-green-500/10 border border-green-500/20';
}
