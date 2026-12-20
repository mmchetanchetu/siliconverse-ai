'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';
import { Activity, Flame, Target, TrendingUp, Rocket, AlertTriangle, BookOpen, GraduationCap, Award, Code } from 'lucide-react';

interface SkillData {
  domain: string;
  score: number;
}

interface ActivityItem {
  id: string;
  type: 'learning' | 'interview' | 'certification';
  title: string;
  domain: string;
  score?: number;
  time: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [skillData, setSkillData] = useState([
    { domain: 'Design Verification', score: 85 },
    { domain: 'RTL Design', score: 72 },
    { domain: 'Physical Design', score: 58 },
    { domain: 'STA', score: 45 },
    { domain: 'Analog', score: 30 },
    { domain: 'DFT', score: 25 },
  ]);

  const [recentActivity, setRecentActivity] = useState([
    {
      id: '1',
      type: 'learning',
      title: 'Completed: SystemVerilog Basics',
      domain: 'Design Verification',
      score: 85,
      time: '2 hours ago',
    },
    {
      id: '2',
      type: 'interview',
      title: 'Interview: NVIDIA Mock DV',
      domain: 'Design Verification',
      score: 87,
      time: '1 day ago',
    },
    {
      id: '3',
      type: 'certification',
      title: 'Certificate: UVM Fundamentals',
      domain: 'Design Verification',
      time: '3 days ago',
    },
  ]);

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Dashboard</h1>
              <p className="text-gray-400 text-sm">
                Welcome back. Here's your learning progress and upcoming interviews.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                data-testid="dashboard-header-interviews"
                onClick={() => router.push('/interviews')}
                className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2"
              >
                <Rocket className="w-4 h-4 mr-2" />
                Start Interview
              </button>
              <button
                type="button"
                data-testid="dashboard-header-learning"
                onClick={() => router.push('/learning-hub')}
                className="px-6 py-3 border border-white/10 bg-navy-800/50 text-white font-bold rounded-xl hover:bg-white/5 transition-all flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4 mr-2" />
                Browse Content
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Courses Completed</div>
                  <div className="text-2xl font-bold text-white mt-1">12</div>
                </div>
                <Activity className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Interviews Taken</div>
                  <div className="text-2xl font-bold text-white mt-1">5</div>
                </div>
                <Target className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Avg. Score</div>
                  <div className="text-2xl font-bold text-white mt-1">78/100</div>
                </div>
                <TrendingUp className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Learning Streak</div>
                  <div className="text-2xl font-bold text-white mt-1">7 days</div>
                </div>
                <Flame className="w-6 h-6 text-orange-400" />
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Skill Radar */}
            <GlassCard className="lg:col-span-3 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-white">Skill Overview</h3>
                <button type="button" data-testid="dashboard-header-analytics" onClick={() => router.push('/analytics')} className="text-xs text-blue-400 hover:text-blue-300">View all</button>
              </div>
              <SkillRadar data={skillData} />
            </GlassCard>

            {/* Recent Activity */}
            <GlassCard className="lg:col-span-4 p-6">
              <h3 className="font-bold text-white mb-6">Recent Activity</h3>
              <div className="space-y-4">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3 p-3 rounded-lg border border-white/5 hover:bg-white/5 transition-colors">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center ${
                      activity.type === 'learning'
                        ? 'bg-green-500/20 text-green-400'
                        : activity.type === 'interview'
                        ? 'bg-blue-500/20 text-blue-400'
                        : 'bg-purple-500/20 text-purple-400'
                    }">
                      {activity.type === 'learning' ? (
                        <GraduationCap className="w-4 h-4" />
                      ) : activity.type === 'interview' ? (
                        <Target className="w-4 h-4" />
                      ) : (
                        <Award className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">{activity.title}</div>
                      <div className="text-xs text-gray-400">{activity.domain} • {activity.time}</div>
                    </div>
                    {activity.score && (
                      <div className="text-sm font-bold text-green-400">{activity.score}/100</div>
                    )}
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* Quick Actions */}
            <GlassCard className="p-6">
              <h3 className="font-bold text-white mb-6">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="quick-action-interviews" onClick={() => router.push('/interviews')}
                  className="flex flex-col items-center gap-2 p-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer text-left"
                >
                  <Code className="w-5 h-5 mb-2 text-blue-400" />
                  <span className="text-sm font-medium text-white">Start Interview</span>
                </button>
                <button
                  type="button"
                  data-testid="quick-action-learning" onClick={() => router.push('/learning-hub')}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-left"
                >
                  <BookOpen className="w-5 h-5 mb-2 text-green-400" />
                  <span className="text-sm font-medium text-white">Browse Content</span>
                </button>
                <button
                  type="button"
                  data-testid="quick-action-certifications" onClick={() => router.push('/certifications')}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-left"
                >
                  <Award className="w-5 h-5 mb-2 text-purple-400" />
                  <span className="text-sm font-medium text-white">View Certs</span>
                </button>
                <button
                  type="button"
                  data-testid="quick-action-analytics" onClick={() => router.push('/analytics')}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-left"
                >
                  <AlertTriangle className="w-5 h-5 mb-2 text-amber-400" />
                  <span className="text-sm font-medium text-white">Weak Areas</span>
                </button>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}

