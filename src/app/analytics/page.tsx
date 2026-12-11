'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';
import { Activity, Flame, Target, TrendingUp, AlertTriangle } from 'lucide.react';

export default function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'skill-gaps' | 'interview-performance'>('overview');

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
          {/* Header */}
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
              <button className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all">
                <Rocket className="w-4 h-4 mr-2" />
                Get AI Recommendations
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Overall Skill Score</div>
                  <div className="text-2xl font-bold text-white mb-1">78%</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Top Domain</div>
                  <div className="text-2xl font-bold text-white mt-1">Design Verification</div>
                </div>
                <Target className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Weakest Domain</div>
                  <div className="text-2xl font-bold text-white mt-1">DFT</div>
                </div>
                <AlertTriangle className="w-6 h-6 text-red-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Learning Streak</div>
                  <div className="text-2xl font-bold text-white mt-1">14 days</div>
                </div>
                <Flame className="w-6 h-6 text-orange-400" />
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Skill Radar */}
            <GlassCard className="lg:col-span-2 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-white">Skill Radar</h3>
                <button className="text-xs text-blue-400 hover:text-blue-300">View all domains</button>
              </div>
              <div className="h-[300px]">
                <SkillRadar data={skillData} />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm text-gray-400">Overall Score: <span className="font-bold text-white">78%</span></span>
                <button className="px-2 py-1 rounded text-xs text-blue-400 hover:bg-blue-500/10">
                  View Details
                </button>
              </div>
            </GlassCard>

            {/* Recent Interviews */}
            <GlassCard className="lg:col-span-2 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-white">Recent Interviews</h3>
              </div>
              <div className="space-y-3">
                {recentInterviews.map((interview) => (
                  <div key={interview.id} className="flex items-center gap-3 p-3 rounded-lg border border-white/10 hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                        <span className="text-[10px] font-bold">{interview.company.charAt(0)}</span>
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-white">{interview.company}</div>
                        <div className="text-xs text-gray-500">{interview.domain}</div>
                      </div>
                      <span className={`text-xs font-bold ${interview.score >= 80 ? 'text-green-400' : interview.score >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {interview.score}/100
                      </span>
                    </div>
                  </div>
                ))}
              </GlassCard>
            </div>

            {/* Weak Areas */}
            <GlassCard className="lg:col-span-1 p-6">
              <h3 className="font-bold text-white mb-6">Weak Areas</h3>
              <div className="space-y-4">
                {weakAreas.map((area) => (
                  <div key={area.domain} className="p-3 rounded-lg border border-white/10">
                    <div className="flex items-start justify-between mb-2">
                      <span className="text-sm font-medium text-white">{area.domain}</div>
                      <span className={`text-xs font-bold ${area.score < 40 ? 'text-red-400' : 'text-yellow-400'}`}>
                        {area.score}/100
                      </span>
                    </div>
                    <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-2">
                      <div className="h-full bg-red-500/30 rounded-full" style={{ width: `${area.score}%` }} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Target: {area.targetScore}/100</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6">
                <button className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-white transition-all">
                  <Rocket className="w-4 h-4 mr-2" />
                  View All Weak Areas
                </button>
              </div>
            </GlassCard>
          </div>

          {/* Recommendations */}
          <GlassCard className="mt-8 p-6">
            <h3 className="font-bold text-white mb-6">AI Recommendations</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recommendations.map((rec, i) => (
                <div key={i} className="p-4 rounded-lg border border-white/10">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400">
                      <span className="text-xs font-bold">{i + 1}</span>
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">{rec}</div>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
