'use client';

import { Progress } from '@/components/ui/progress'; 

interface ProgressCardProps {
  domain: string;
  score: number;
  target: number;
  timeSpent: number;
  topicsCompleted: number;
  totalTopics: number;
  streak: number;
}

export default function ProgressCard({
  domain,
  score,
  target,
  timeSpent,
  topicsCompleted,
  totalTopics,
  streak,
}: ProgressCardProps) {
  const skillPercentage = Math.min(100, score);
  const completionPercentage = totalTopics > 0 ? Math.round((topicsCompleted / totalTopics) * 100) : 0;

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <div className="bg-navy-800/50 border border-white/10 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-400 bg-blue-500/10">
            <span className="text-xs font-bold">{domain.charAt(0)}</span>
          </div>
          <span className={`text-xs font-bold ${getScoreColor(score)}`}>
            {score}/100
          </span>
        </div>
        <span className="text-xs font-bold text-gray-400">{streak} day streak</span>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
        <span>Progress</span>
        <span>{completionPercentage}%</span>
      </div>
      <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-6">
        <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 rounded-full" style={{ width: `${completionPercentage}%` }} />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="p-3 rounded bg-white/5 border border-white/10">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Score</div>
          <div className="text-lg font-bold text-white">{score}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-white">{topicsCompleted}</span>
          <span className="text-xs text-gray-500">/ {totalTopics}</div>
        <div className="text-xs text-gray-500">topics</span>
        </div>
        <div className="text-xs font-bold text-white">{timeSpent}m</div>
        <div className="text-xs text-gray-500">time spent</div>
      </div>

      {/* Recommendations */}
      <div className="mt-4">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">AI Recommendations</h3>
        <div className="space-y-2">
          <div className="flex items-start gap-3 p-3 rounded bg-white/5 border border-white/10">
            <span className="text-xs font-bold text-blue-400 mt-0.5">💡</span>
            <span className="text-xs text-gray-300">Practice UVM assertions this week to boost score by 15%</span>
          </div>
          <div className="flex items-start gap-3 py-2">
            <span className="text-xs font-bold text-yellow-400 mt-0.5">⏱️</span>
            <span className="text-xs text-gray-300">Spend 30 min/day to maintain streak</span>
          </div>
        </div>
      </div>
    </div>
  );
}

