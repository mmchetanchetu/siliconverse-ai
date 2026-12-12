'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { CircuitBoard, Chip, CircuitBoard as ChipIcon, Bug } from 'lucide-react';

const physicalDesignTopics = [
  { name: 'Floorplanning', difficulty: 'beginner', completed: true },
  { name: 'Placement', difficulty: 'beginner', completed: true },
  { name: 'CTS (Clock Tree Synthesis)', difficulty: 'intermediate', completed: false },
  { name: 'Routing', difficulty: 'intermediate', status: 'locked' },
  { domain: 'STA', name: 'Timing Signoff', slug: 'sta-signoff', difficulty: 'advanced', order_index: 5 },
];

export default function LearningHubPage() {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Physical Design</h1>
              <p className="text-gray-400">Floorplanning, placement, CTS, routing, and signoff for silicon implementation.</p>
            </div>
          </div>

          {/* Topic Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { name: 'Floorplanning', difficulty: 'beginner', completed: true },
              { name: 'Placement', difficulty: 'beginner', completed: true },
              { name: 'Clock Tree Synthesis (CTS)', difficulty: 'intermediate', completed: false },
              { name: 'Routing', difficulty: 'intermediate', completed: false },
              { name: 'STA Signoff', difficulty: 'advanced', completed: false },
            ].map((topic) => (
              <div key={topic.name} className="p-4 rounded-lg border border-white/10 hover:border-blue-500/50 transition-all cursor-pointer group">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-medium text-white">{topic.name}</h3>
                    <span className={`text-xs px-2 py-1 rounded ${
                      topic.difficulty === 'beginner' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                      topic.difficulty === 'intermediate' ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20' :
                      'text-purple-400 bg-purple-500/10 border border-purple-500/20'
                    }`}>
                      {topic.difficulty.charAt(0).toUpperCase() + topic.difficulty.slice(1)}
                    </span>
                  </div>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center ${
                    topic.completed ? 'bg-green-500/20 text-green-400' :
                    topic.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400' :
                    'bg-white/5 text-gray-500 border border-white/10'
                  }">
                    {topic.status === 'completed' ? '✓' : topic.status === 'in_progress' ? '▶' : '⟳'}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500/30 rounded-full" style={{ width: '40%' }} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-gray-500 mt-1">
                    <span>60%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Actions */}
          <div className="mt-8 flex flex-wrap gap-4">
            <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 hover:bg-white/5 hover:text-white transition-colors">
              <ChipIcon className="w-4 h-4 mr-2" />
              New Layout Project
            </button>
            <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
              <Bug className="w-4 h-4 mr-2" />
              View DRC Errors
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

