'use client';

import { useState, useEffect, useCallback } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Rocket, CheckCircle, Clock, RefreshCw, Play, Bug, Layers, Target } from 'lucide-react';

interface RoadmapNode {
  id: string;
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  score?: number;
  timeSpent: number;
}

interface Roadmap {
  id: string;
  title: string;
  domain: string;
  experienceLevel: string;
  careerGoal: string;
  status: 'active' | 'completed' | 'paused';
  aiGenerated: boolean;
  progress: number;
  nodes: RoadmapNode[];
}

const ROADMAPS: Roadmap[] = [
  {
    id: '1',
    title: 'Beginner DV Engineer Roadmap',
    domain: 'Design Verification',
    experienceLevel: 'Beginner',
    careerGoal: 'DV Engineer at NVIDIA',
    status: 'active',
    aiGenerated: true,
    progress: 45,
    nodes: [
      { id: 'n1', topic: 'Verilog Basics', difficulty: 'beginner', status: 'completed', score: 85, timeSpent: 120 },
      { id: 'n2', topic: 'SystemVerilog Basics', difficulty: 'beginner', status: 'completed', score: 78, timeSpent: 180 },
      { id: 'n3', topic: 'Assertions (SVA)', difficulty: 'intermediate', status: 'completed', score: 72, timeSpent: 150 },
      { id: 'n4', topic: 'UVM Phases', difficulty: 'intermediate', status: 'in_progress', score: 0, timeSpent: 45 },
      { id: 'n5', topic: 'UVM Sequencer', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n6', topic: 'UVM Driver', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n7', topic: 'UVM Monitor', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n8', topic: 'UVM Scoreboard', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
    ],
  },
  {
    id: '2',
    title: 'Senior DV Engineer Roadmap',
    domain: 'Design Verification',
    experienceLevel: 'senior',
    careerGoal: 'Senior DV Engineer at NVIDIA',
    status: 'active',
    aiGenerated: true,
    progress: 30,
    nodes: [
      { id: 'n7', topic: 'Formal Verification Basics', difficulty: 'advanced', status: 'in_progress', score: 0, timeSpent: 90 },
      { id: 'n8', topic: 'CPU Verification', difficulty: 'advanced', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n9', topic: 'Cache Coherency', difficulty: 'advanced', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n10', topic: 'Performance Verification', difficulty: 'advanced', status: 'pending', score: 0, timeSpent: 0 },
    ],
  },
  {
    id: '3',
    title: 'Analog Layout Beginner',
    domain: 'Analog Layout',
    experienceLevel: 'beginner',
    careerGoal: 'Analog Layout Engineer',
    status: 'active',
    aiGenerated: true,
    progress: 10,
    nodes: [
      { id: 'n11', topic: 'Matching Techniques', difficulty: 'beginner', status: 'in_progress', score: 0, timeSpent: 45 },
      { id: 'n12', topic: 'Common Centroid', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n13', topic: 'Guard Rings', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
    ],
  },
];

const getStatusColor = (status: string) => {
  switch (status) {
    case 'completed': return 'text-green-400 bg-green-500/10 border-green-500/20';
    case 'in_progress': return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
    case 'paused': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
    default: return 'text-gray-500 bg-white/5 border border-white/10';
  }
};

const getDifficultyColor = (difficulty: string) => {
  switch (difficulty) {
    case 'beginner': return 'text-green-400 bg-green-500/10 border border-green-500/20';
    case 'intermediate': return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
    case 'advanced': return 'text-red-400 bg-red-500/10 border border-red-500/20';
    default: return 'text-gray-500 bg-white/5 border border-white/10';
  }
};

export default function RoadmapsPage() {
  const [activeRoadmap, setActiveRoadmap] = useState<string | null>('1');

  const activeRoadmapData = ROADMAPS.find(r => r.id === activeRoadmap) || ROADMAPS[0];
  const overallProgress = activeRoadmapData.progress;

  const handleRegenerate = (roadmapId: string) => {
    setActiveRoadmap(roadmapId);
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
              <h1 className="text-3xl font-bold mb-2">Adaptive Learning Roadmaps</h1>
              <p className="text-gray-400">
                AI-generated learning paths tailored to your domain, experience level, and career goals.
              </p>
            </div>
            <button
              className="flex items-center gap-2 px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all"
            >
              <Rocket className="w-4 h-4 mr-2" />
              Generate New Roadmap
            </button>
          </div>

          {/* Roadmap Selection */}
          <div className="flex gap-3 mb-8">
            {ROADMAPS.map((roadmap) => (
              <button
                key={roadmap.id}
                onClick={() => setActiveRoadmap(roadmap.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                  activeRoadmap === roadmap.id
                    ? 'bg-blue-500/20 border-blue-500 text-white'
                    : 'bg-white/10 text-gray-400 border border-white/10 hover:bg-white/5 hover:border-white/20'
                }`}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-1 ${
                  roadmap.status === 'active' ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-gray-400'
                }">
                  <div className="w-4 h-4 rounded-full bg-blue-500 text-navy-900 text-[10px] font-bold flex items-center justify-center">
                    {roadmap.progress}%
                  </div>
                </div>
                <div className="flex-1">
                  <div className="font-medium text-white">{roadmap.title}</div>
                  <div className="text-xs text-gray-400">{roadmap.domain} • {roadmap.experienceLevel}</div>
                </div>
                <span className="text-xs font-bold text-navy-900 bg-white/20 px-2 py-1 rounded">
                  {roadmap.progress}%
                </span>
              </div>
            ))}
          </div>

          {/* Roadmap Details */}
          {activeRoadmap && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Roadmap Nodes */}
              <div className="lg:col-span-3 space-y-4">
                <h3 className="font-bold text-white mb-4">Topics</h3>
                <div className="space-y-3">
                  {activeRoadmapData.nodes.map((node) => (
                    <div key={node.id} className="flex items-start gap-3 p-3 rounded-lg border border-white/10 transition-all hover:border-blue-500/50 cursor-pointer group">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center ${
                        node.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                        node.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400' :
                        'bg-white/10 text-gray-400'
                      }">
                        {node.status === 'completed' ? (
                          <CheckCircle className="w-4 h-4" />
                        ) : node.status === 'in_progress' ? (
                          <Play className="w-4 h-4 animate-spin" />
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-white">{node.topic}</div>
                        <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                          <span className={`text-xs font-bold ${getDifficultyColor(node.difficulty)}`}>
                            {node.difficulty}
                          </span>
                          <span className="ml-1">{node.score !== undefined ? `${node.score}/100` : '--'}</span>
                        </div>
                      </div>
                      <span className={`text-xs font-bold ${getStatusColor(node.status)}`}>
                        {node.status.charAt(0).toUpperCase() + node.status.slice(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Progress Details */}
              <GlassCard className="lg:col-span-6 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-white">Progress Overview</h2>
                  <span className="text-xs font-bold text-white">{activeRoadmap.progress}% Complete</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-6">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${activeRoadmap.progress}%` }} />
                </div>

                <div className="space-y-4">
                  {activeRoadmapData.nodes.map((node) => (
                    <div key={node.id} className="flex items-center justify-between p-3 rounded-lg border border-white/5">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold ${getDifficultyColor(node.difficulty)}`}>
                            {node.topic}
                          </span>
                          <span className="text-xs text-gray-400 ml-1">{node.difficulty}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {node.status === 'completed' ? `Completed - Score: ${node.score}/100` :
                            node.status === 'in_progress' ? `In Progress - ${node.timeSpent} min` :
                              `Pending - Not started`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {node.status === 'completed' && (
                          <span className="text-green-400 text-sm font-bold">Completed</span>
                        )}
                        {node.status === 'in_progress' && (
                          <button className="px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs">
                            Continue
                          </button>
                        )}
                        {node.status === 'pending' && (
                          <button className="px-2 py-1 rounded bg-white/10 text-white/50 border border-white/10 text-xs hover:bg-white/5 hover:text-white transition-colors">
                            Start
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            </div>

            {/* AI Actions */}
            <GlassCard className="lg:col-span-1 p-6">
              <h3 className="font-bold text-white mb-6">AI Actions</h2>
              <div className="space-y-4">
                <button
                  className="flex items-center gap-3 px-4 py-3 rounded-lg border border-white/10 text-white text-sm font-medium hover:bg-white/5 transition-all"
                >
                  <Rocket className="w-4 h-4 mr-2" />
                  <span>Regenerate Roadmap</span>
                </button>
                <button
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-white hover:bg-white/5 transition-colors"
                >
                  <ChevronRight className="w-4 h-4 mr-2" />
                  <span>Next Topic</span>
                </button>
                <button
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-white hover:bg-white/5 transition-colors"
                >
                  <Bug className="w-4 h-4 mr-2" />
                  <span>Flag for Review</span>
                </button>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  );
}

