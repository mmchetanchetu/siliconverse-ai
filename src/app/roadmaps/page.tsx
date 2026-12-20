'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Rocket, CheckCircle, Clock, RefreshCw, Play, Bug, ChevronRight, Info } from 'lucide-react';
import {
  INITIAL_ROADMAPS,
  ROADMAP_TEMPLATES,
  computeProgress,
  type Roadmap,
} from '@/lib/roadmap-data';

const getStatusColor = (status: string) => {
  switch (status) {
    case 'completed':
      return 'text-green-400 bg-green-500/10 border-green-500/20';
    case 'in_progress':
      return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
    case 'paused':
      return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
    default:
      return 'text-gray-500 bg-white/5 border border-white/10';
  }
};

const getDifficultyColor = (difficulty: string) => {
  switch (difficulty) {
    case 'beginner':
      return 'text-green-400 bg-green-500/10 border border-green-500/20';
    case 'intermediate':
      return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
    case 'advanced':
      return 'text-red-400 bg-red-500/10 border border-red-500/20';
    default:
      return 'text-gray-500 bg-white/5 border border-white/10';
  }
};

export default function RoadmapsPage() {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>(INITIAL_ROADMAPS);
  const [activeRoadmap, setActiveRoadmap] = useState('1');
  const [templateIndex, setTemplateIndex] = useState(0);
  const [notice, setNotice] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const activeRoadmapData = roadmaps.find((r) => r.id === activeRoadmap) || roadmaps[0];
  const overallProgress = computeProgress(activeRoadmapData);

  const updateActive = (updater: (roadmap: Roadmap) => Roadmap) => {
    setRoadmaps((prev) =>
      prev.map((r) => {
        if (r.id !== activeRoadmapData.id) return r;
        const next = updater(r);
        return { ...next, progress: computeProgress(next) };
      })
    );
  };

  const handleGenerate = () => {
    const tpl = ROADMAP_TEMPLATES[templateIndex % ROADMAP_TEMPLATES.length];
    const id = `gen-${Date.now()}`;
    const newRoadmap: Roadmap = {
      id,
      title: tpl.title,
      domain: tpl.domain,
      experienceLevel: tpl.experienceLevel,
      careerGoal: tpl.careerGoal,
      status: 'active',
      aiGenerated: true,
      progress: 0,
      nodes: tpl.topics.map((t, i) => ({
        id: `${id}-n${i}`,
        topic: t.topic,
        difficulty: t.difficulty,
        status: 'pending',
        score: 0,
        timeSpent: 0,
      })),
    };
    setRoadmaps((prev) => [...prev, newRoadmap]);
    setActiveRoadmap(id);
    setTemplateIndex((i) => i + 1);
    setNotice({ type: 'success', text: `Generated a new roadmap: ${tpl.title}` });
  };

  const handleNodeAction = (nodeId: string) => {
    const node = activeRoadmapData.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const message = node.status === 'in_progress' ? `Completed "${node.topic}".` : `Started "${node.topic}".`;
    updateActive((r) => ({
      ...r,
      nodes: r.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        if (n.status === 'in_progress') {
          return { ...n, status: 'completed', score: n.score || 80, timeSpent: n.timeSpent || 60 };
        }
        return { ...n, status: 'in_progress' };
      }),
    }));
    setNotice({ type: 'success', text: message });
  };

  const handleNextTopic = () => {
    const pending = activeRoadmapData.nodes.find((n) => n.status === 'pending');
    if (pending) {
      handleNodeAction(pending.id);
      return;
    }
    const inProgress = activeRoadmapData.nodes.find((n) => n.status === 'in_progress');
    if (inProgress) {
      handleNodeAction(inProgress.id);
      return;
    }
    setNotice({ type: 'info', text: 'All topics in this roadmap are already completed.' });
  };

  const handleRegenerate = () => {
    setRoadmaps((prev) =>
      prev.map((r) =>
        r.id === activeRoadmapData.id
          ? {
              ...r,
              progress: 0,
              nodes: r.nodes.map((n) => ({ ...n, status: 'pending' as const, score: 0, timeSpent: 0 })),
            }
          : r
      )
    );
    setNotice({ type: 'success', text: 'Roadmap regenerated. All topics were reset to pending.' });
  };

  const handleFlag = () => {
    setNotice({ type: 'info', text: `Flagged "${activeRoadmapData.title}" for review. An AI mentor will re-check the ordering of topics.` });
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
              type="button"
              onClick={handleGenerate}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all"
            >
              <Rocket className="w-4 h-4 mr-2" />
              Generate New Roadmap
            </button>
          </div>

          {notice && (
            <div
              role="status"
              className={`mb-6 flex items-center gap-2 p-3 rounded-lg border text-sm ${
                notice.type === 'success'
                  ? 'bg-green-500/10 border-green-500/20 text-green-400'
                  : 'bg-blue-500/10 border-blue-500/20 text-blue-300'
              }`}
            >
              <Info className="w-4 h-4 shrink-0" /> {notice.text}
            </div>
          )}

          {/* Roadmap Selection */}
          <div className="flex flex-wrap gap-3 mb-8">
            {roadmaps.map((roadmap) => {
              const p = computeProgress(roadmap);
              return (
                <button
                  key={roadmap.id}
                  type="button"
                  onClick={() => setActiveRoadmap(roadmap.id)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                    activeRoadmap === roadmap.id
                      ? 'bg-blue-500/20 border-blue-500 text-white'
                      : 'bg-white/10 text-gray-400 border border-white/10 hover:bg-white/5 hover:border-white/20'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center ${
                    roadmap.status === 'active' ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-gray-400'
                  }">
                    <div className="w-4 h-4 rounded-full bg-blue-500 text-navy-900 text-[10px] font-bold flex items-center justify-center">
                      {p}%
                    </div>
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-medium text-white">{roadmap.title}</div>
                    <div className="text-xs text-gray-400">
                      {roadmap.domain} • {roadmap.experienceLevel}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-navy-900 bg-white/20 px-2 py-1 rounded">{p}%</span>
                </button>
              );
            })}
          </div>

          {/* Roadmap Details */}
          {activeRoadmapData && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Roadmap Nodes */}
              <div className="lg:col-span-3 space-y-4">
                <h3 className="font-bold text-white mb-4">Topics</h3>
                <div className="space-y-3">
                  {activeRoadmapData.nodes.map((node) => (
                    <div
                      key={node.id}
                      className="flex items-start gap-3 p-3 rounded-lg border border-white/10 transition-all hover:border-blue-500/50 cursor-pointer group"
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          node.status === 'completed'
                            ? 'bg-green-500/20 text-green-400'
                            : node.status === 'in_progress'
                            ? 'bg-blue-500/20 text-blue-400'
                            : 'bg-white/10 text-gray-400'
                        }`}
                      >
                        {node.status === 'completed' ? (
                          <CheckCircle className="w-4 h-4" />
                        ) : node.status === 'in_progress' ? (
                          <Play className="w-4 h-4" />
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-white">{node.topic}</div>
                        <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                          <span className={`text-xs font-bold ${getDifficultyColor(node.difficulty)}`}>{node.difficulty}</span>
                          <span className="ml-1">{node.score !== undefined ? `${node.score}/100` : '--'}</span>
                        </div>
                      </div>
                      <span className={`text-xs font-bold ${getStatusColor(node.status)}`}>
                        {node.status.charAt(0).toUpperCase() + node.status.slice(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Progress Details */}
              <GlassCard className="lg:col-span-6 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-white">Progress Overview</h3>
                  <span className="text-xs font-bold text-white">{overallProgress}% Complete</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-6">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full transition-all"
                    style={{ width: `${overallProgress}%` }}
                  />
                </div>

                <div className="space-y-4">
                  {activeRoadmapData.nodes.map((node) => (
                    <div key={node.id} className="flex items-center justify-between p-3 rounded-lg border border-white/5">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold ${getDifficultyColor(node.difficulty)}`}>{node.topic}</span>
                          <span className="text-xs text-gray-400 ml-1">{node.difficulty}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {node.status === 'completed'
                            ? `Completed - Score: ${node.score}/100`
                            : node.status === 'in_progress'
                            ? `In Progress - ${node.timeSpent} min`
                            : 'Pending - Not started'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {node.status === 'completed' && (
                          <span className="text-green-400 text-sm font-bold">Completed</span>
                        )}
                        {node.status === 'in_progress' && (
                          <button
                            type="button"
                            onClick={() => handleNodeAction(node.id)}
                            className="px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs hover:bg-blue-500/20 transition-colors"
                          >
                            Continue
                          </button>
                        )}
                        {node.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleNodeAction(node.id)}
                            className="px-2 py-1 rounded bg-white/10 text-white/70 border border-white/10 text-xs hover:bg-white/20 hover:text-white transition-colors"
                          >
                            Start
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>

              <GlassCard className="lg:col-span-3 p-6">
                <h3 className="font-bold text-white mb-6">AI Actions</h3>
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-white/10 text-white text-sm font-medium hover:bg-white/5 transition-all"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Regenerate Roadmap</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextTopic}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-white hover:bg-white/5 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>Next Topic</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFlag}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-white hover:bg-white/5 transition-colors"
                  >
                    <Bug className="w-4 h-4" />
                    <span>Flag for Review</span>
                  </button>
                </div>
              </GlassCard>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
