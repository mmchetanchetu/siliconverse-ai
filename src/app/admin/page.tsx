'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Users, BarChart3, Search, AlertTriangle, TrendingUp, Mail, Rocket, Bell, Star, UsersIcon } from 'lucide-react';

const adminModules = [
  { id: 'users', label: 'Users', icon: Users, desc: 'User management & engagement' },
  { id: 'metrics', label: 'Metrics', icon: BarChart3, desc: 'Platform analytics' },
  { id: 'search-trends', label: 'Search Trends', icon: Search, desc: 'Most searched topics' },
  { id: 'content-gaps', label: 'Content Gaps', icon: AlertTriangle, desc: 'AI topic suggestions' },
  { id: 'interview-analytics', label: 'Interview Analytics', icon: Mail, desc: 'Performance by company' },
];

const contentGaps = [
  { id: '1', topic: 'UVM Register Model', domain: 'Design Verification', gapScore: 87, aiSuggestion: 'Create comprehensive UVM RAL tutorial with practical examples', status: 'open' },
  { id: '2', topic: 'PCIe Link Training', domain: 'Physical Design', gapScore: 76, aiSuggestion: 'PCIe Gen4/Gen5 link training tutorial', status: 'in_progress' },
  { id: '3', topic: 'ML for EDA', domain: 'AI for Semiconductor', gapScore: 71, aiSuggestion: 'Machine learning for automated verification tutorial', status: 'open' },
];

const getGapColor = (score: number) => {
  if (score >= 80) return 'text-red-400 bg-red-500/10 border-red-500/20';
  if (score >= 60) return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
  return 'text-green-400 bg-green-500/10 border border-green-500/20';
};

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">Admin AI Dashboard</h1>
              <p className="text-gray-400">Manage users, monitor engagement, identify content gaps, and get AI-powered suggestions.</p>
            </div>
            <button className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2">
              <Rocket className="w-4 h-4 mr-2" />
              Export Report
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Users</div>
                  <div className="text-2xl font-bold text-blue-400">12,450</div>
                </div>
                <Users className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Active Users</div>
                  <div className="text-2xl font-bold text-white">3,420</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Premium Users</div>
                  <div className="text-2xl font-bold text-white">890</div>
                </div>
                <Star className="w-6 h-6 text-yellow-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">New This Month</div>
                  <div className="text-2xl font-bold text-white">450</div>
                </div>
                <Bell className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <GlassCard className="p-6 hover:border-blue-500/50 transition-all cursor-pointer group">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h4 className="font-bold text-white mb-1">Content Gaps</h4>
                  <div className="text-xs text-gray-400">Topics with high demand and low content supply</div>
                </div>
                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-1 rounded">{contentGaps.length}</span>
              </div>
              <div className="space-y-3">
                {contentGaps.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg border border-white/10">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h5 className="font-medium text-white">{c.topic}</h5>
                        <div className="text-xs text-gray-400">{c.domain}</div>
                      </div>
                      <span className={`text-xs font-bold ${getGapColor(c.gapScore)}`}>{c.gapScore}%</span>
                    </div>
                    <p className="text-xs text-gray-400 mb-2">{c.aiSuggestion}</p>
                    <span className={`text-xs font-bold ${getGapColor(c.gapScore)}`}>{c.gapScore}%</span>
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

function gapColor(score: number) {
  if (score >= 80) return 'text-red-400 bg-red-500/10 border-red-500/20';
  if (score >= 60) return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
  return 'text-green-400 bg-green-500/10 border border-green-500/20';
}

