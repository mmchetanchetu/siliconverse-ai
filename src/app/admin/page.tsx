'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Users, BarChart3, Search, AlertTriangle, TrendingUp, Mail, Rocket, Bell, UsersIcon } from 'lucide.react';

interface UserStats {
  total: number;
  active: number;
  premium: number;
  newThisMonth: number;
}

interface ContentGap {
  id: string;
  topic: string;
  domain: string;
  gapScore: number;
  aiSuggestion: string;
  status: 'open' | 'in_progress' | 'resolved';
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'content-gaps' | 'ai-suggestions' | 'search-trends'>('overview');
  const [userStats, setUserStats] = useState<UserStats>({
    total: 12450,
    active: 3420,
    premium: 890,
    newThisMonth: 450,
  });
  const [contentGaps, setContentGaps] = useState([
    {
      id: '1',
      topic: 'Assertion-Based Verification',
      domain: 'Design Verification',
      gapScore: 87,
      aiSuggestion: 'Create comprehensive SVA tutorial with practical examples and testbenches',
      status: 'open',
    },
    {
      id: '2',
      topic: 'UVM Register Model',
      domain: 'Design Verification',
      gapScore: 82,
      aiSuggestion: 'Generate tutorial on backdoor access and frontdoor access patterns with examples',
      status: 'in_progress',
    },
    {
      id: '3',
      topic: 'PCIe Link Training',
      domain: 'Physical Design',
      gapScore: 76,
      aiSuggestion: 'Create guide on PCIe Gen4/Gen5 link training sequences and troubleshooting',
      status: 'open',
    },
    {
      id: '4',
      topic: 'CPU Power Management',
      domain: 'Analog Design',
      gapScore: 71,
      aiSuggestion: 'Create tutorial on power gating and clock gating implementation strategies',
      status: 'open',
    },
  ]);

  const getGapColor = (score: number) => {
    if (score >= 80) return 'text-red-400 bg-red-500/10 border-red-500/20';
    if (score >= 60) return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
    return 'text-green-400 bg-green-500/10 border border-green-500/20';
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Admin AI Dashboard</h1>
              <p className="text-gray-400">
                Manage users, monitor engagement, identify content gaps, and get AI-powered suggestions.
              </p>
            </div>
            <button
              className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2"
            >
              <Rocket className="w-4 h-4 mr-2" />
              Export Report
            </button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Users</div>
                  <div className="text-2xl font-bold text-blue-400">{userStats.total}</div>
                </div>
                <Users className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Active Users</div>
                  <div className="text-2xl font-bold text-white mt-1">{userStats.active}</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Premium Users</div>
                  <div className="text-2xl font-bold text-white mt-1">{userStats.premium}</div>
                </div>
                <Star className="w-6 h-6 text-yellow-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">New This Month</div>
                  <div className="text-2xl font-bold text-white mt-1">{userStats.newThisMonth}</div>
                </div>
                <Bell className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mb-8">
            {['overview', 'content-gaps', 'ai-suggestions', 'search-trends'] as const}.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  activeTab === tab
                    ? 'bg-blue-500 text-navy-900'
                    : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1).replace('-', ' ')}
              </button>
            ))}
          </div>

          {/* Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Content Gaps */}
            <GlassCard className="lg:col-span-2 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-white">Content Gaps</h2>
                <span className="text-xs font-bold text-red-400 bg-red-500/10 px-2 py-1 rounded">{contentGaps.filter(g => g.status === 'open').length} Open</span>
              </div>
              <div className="space-y-3">
                {contentGaps.map((gap) => (
                  <div key={gap.id} className="p-3 rounded-lg border border-white/10 hover:bg-white/5 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${getGapColor(gap.gapScore)}`}>
                          {gap.gapScore}%
                        </span>
                        <span className="text-xs text-gray-400">{gap.domain}</span>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded ${
                        gap.status === 'open' ? 'bg-red-500/10 text-red-400' :
                        gap.status === 'in_progress' ? 'bg-yellow-500/10 text-yellow-400' :
                          'bg-green-500/10 text-green-400 border border-green-500/20'
                      }`}>
                        {gap.status.charAt(0).toUpperCase() + gap.status.slice(1)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <h4 className="font-medium text-white">{gap.topic}</h4>
                      <p className="text-xs text-gray-400 mt-1">{gap.ai_suggestion}</p>
                    </div>
                  </div>
                ))}
              </GlassCard>

              {/* Quick Actions */}
              <GlassCard className="p-6 mt-6">
                <h3 className="font-bold text-white mb-6">Quick Actions</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-gray-400 hover:bg-white/5 hover:text-white transition-all"
                  >
                    <Users className="w-4 h-4 mr-2 text-blue-400" />
                    <span className="text-sm font-medium text-white">Review New Users</span>
                  </button>
                  <button
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-blue-300 transition-colors text-left"
                  >
                    <Document className="w-4 h-4 mr-2 text-blue-400" />
                    <span className="text-sm font-medium text-white">Review Content</span>
                  </button>
                  <button
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors text-left"
                  >
                    <Award className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium text-white">Generate Certificates</span>
                  </button>
                </div>
              </GlassCard>
            </div>

            {/* Right Column - Content Gaps & AI Suggestions */}
            <GlassCard className="lg:col-span-1 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-white">AI Content Suggestions</h2>
                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-1 rounded border border-blue-500/20">
                  AI-Powered
                </span>
              </div>
              <div className="space-y-4">
                {contentGaps.map((gap) => (
                  <div key={gap.id} className="p-3 rounded-lg border border-white/10 hover:bg-white/5 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${getGapColor(gap.gapScore)}`}>
                          {gap.gapScore}%
                        </span>
                        <span className="text-xs text-gray-400">{gap.domain}</span>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded ${
                        gap.status === 'open' ? 'bg-red-500/10 text-red-400' :
                        gap.status === 'in_progress' ? 'bg-yellow-500/10 text-yellow-400' :
                          'bg-green-500/10 text-green-400 border border-green-500/20'
                      }`}>
                        {gap.status.charAt(0).toUpperCase() + gap.status.slice(1)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <h4 className="font-medium text-white">{gap.topic}</h4>
                      <p className="text-xs text-gray-400 mt-1">{gap.ai_suggestion}</p>
                    </div>
                  </div>
                ))}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-blue-300 transition-colors text-left"
                  >
                    <Rocket className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium text-white">Generate Content</span>
                  </button>
                </div>
              </GlassCard>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VerifyIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function getGapColor(score: number): string {
  if (score >= 80) return 'text-red-400 bg-red-500/10 border-red-500/20';
  if (score >= 60) return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
  return 'text-green-400 bg-green-500/10 border border-green-500/20';
}
