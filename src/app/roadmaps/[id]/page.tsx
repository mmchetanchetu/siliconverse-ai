'use client';

import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { ChevronRight, Play, CheckCircle, Clock, ArrowLeft } from 'lucide-react';
import { INITIAL_ROADMAPS, computeProgress } from '@/lib/roadmap-data';

export default function RoadmapDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const roadmap = INITIAL_ROADMAPS.find((r) => r.id === params.id);

  if (!roadmap) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center px-6">
        <div className="text-center space-y-4">
          <div className="text-gray-400 text-lg">Roadmap not found</div>
          <button
            type="button"
            onClick={() => router.push('/roadmaps')}
            className="px-5 py-2.5 rounded-lg bg-gradient-electric text-navy-900 font-bold"
          >
            Back to Roadmaps
          </button>
        </div>
      </div>
    );
  }

  const nodes = roadmap.nodes || [];
  const completed = nodes.filter((n) => n.status === 'completed').length;
  const progress = computeProgress(roadmap);

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <button
              type="button"
              onClick={() => router.push('/roadmaps')}
              className="flex items-center gap-2 text-sm text-gray-400 hover:text-white mb-4"
            >
              <ArrowLeft className="w-4 h-4" /> All Roadmaps
            </button>
            <h1 className="text-3xl font-bold mb-2">{roadmap.title}</h1>
            <p className="text-gray-400">
              {roadmap.experienceLevel} • {roadmap.domain}
            </p>
            <p className="text-sm text-gray-500 mt-2">{roadmap.careerGoal || 'No career goal set'}</p>
          </div>

          <div className="mb-8">
            <div className="flex justify-between text-sm text-gray-400 mb-2">
              <span>Progress</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-electric rounded-full" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {completed} of {nodes.length} topics completed
            </p>
          </div>

          <div className="space-y-3">
            {nodes.map((node, i) => {
              const status = node.status;
              const isActive = status === 'in_progress';
              const isDone = status === 'completed';
              return (
                <GlassCard
                  key={node.id}
                  className={`p-4 flex items-center gap-4 transition-all ${
                    isActive ? 'border-blue-500/50 bg-blue-500/5' : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition-all">
                    {isDone ? (
                      <CheckCircle className="w-5 h-5 text-green-400" />
                    ) : isActive ? (
                      <Play className="w-4 h-4 text-blue-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-gray-500" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`font-medium ${isDone ? 'text-green-400' : isActive ? 'text-blue-400' : 'text-white'}`}>
                        {node.topic || 'Topic ' + (i + 1)}
                      </span>
                      {isDone && <span className="text-xs text-green-400">Completed</span>}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {node.difficulty} • {node.status.replace('_', ' ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Open ${node.topic} in roadmaps`}
                    onClick={() => router.push('/roadmaps')}
                    className="text-gray-400 hover:text-blue-400 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </GlassCard>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
