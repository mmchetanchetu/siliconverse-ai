import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { CheckCircle, XCircle, AlertTriangle, Trophy, RefreshCw, ChevronRight, Play } from 'lucide-react';

export default function LayoutResultPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Challenge Results</h1>
              <p className="text-gray-400">Review your layout submission</p>
            </div>
            <div className="flex gap-3">
              <button
                className="px-4 py-2 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4 mr-1" />
                Try Again
              </button>
              <button
                className="px-4 py-2 border border-white/10 bg-navy-800/50 text-white font-bold rounded-lg hover:bg-white/5 transition-all flex items-center gap-2"
              >
                <ChevronRight className="w-4 h-4 mr-1" />
                Next Challenge
              </button>
            </div>
          </div>

          {/* Result Summary */}
          <GlassCard className="p-8 mb-8 text-center">
            <div className="flex items-center justify-center gap-4 mb-6">
              <div className="text-6xl font-bold text-blue-400">87</div>
              <div className="text-xs font-medium text-gray-400">/ 100</div>
            </div>
            <div className="flex items-center justify-center gap-2 mt-4">
              <CheckCircle className="w-6 h-6 text-green-400" />
              <span className="text-green-400 font-bold">Challenge Passed</span>
            </div>
            <p className="text-gray-400 mt-4">+50 XP earned</p>
          </GlassCard>

          {/* Score Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <GlassCard className="p-6">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                Strengths
              </h3>
              <ul className="space-y-3 text-sm text-gray-300">
                <li className="flex items-start gap-2">
                  <span className="text-green-400 mt-0.5">✓</span>
                  Correct device placement
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-400 mt-0.5">✓</span>
                  Proper power/ground connections
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-400 mt-0.5">✓</span>
                  No DRC violations
                </li>
              </ul>
            </GlassCard>
            <GlassCard className="p-6">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                Improvements
              </h3>
              <ul className="space-y-3 text-sm text-gray-300">
                <li className="flex items-start gap-2">
                  <span className="text-yellow-400 mt-0.5">▲</span>
                  Consider adding guard rings for noise isolation
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-yellow-400 mt-0.5">▲</span>
                  Try common centroid layout for better matching
                </li>
              </ul>
            </GlassCard>
          </div>

          {/* AI Feedback */}
          <GlassCard className="p-6 mb-8">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-blue-400" />
              AI Coach Feedback
            </h3>
            <div className="prose prose-invert text-gray-300 max-w-none">
              <p>
                Great job on your first layout! You've correctly placed the NMOS and PMOS
                transistors with proper power and ground connections. Your DRC check passed
                with no violations, which shows good attention to design rules.
              </p>
              <p>
                              For your next challenge, try exploring common centroid layout
                  techniques to improve matching in differential pairs. This will help you
                  understand how layout symmetry affects circuit performance.
              </p>
            </div>
          </GlassCard>

          {/* Next Steps */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <GlassCard className="p-6 hover:border-blue-500/50 transition-all cursor-pointer">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center mb-4">
                <Play className="w-5 h-5 text-blue-400" />
              </div>
              <h4 className="font-bold text-white mb-2">Next Challenge</h4>
              <p className="text-sm text-gray-400">Common Centroid Pair</p>
            </GlassCard>
            <GlassCard className="p-6 hover:border-blue-500/50 transition-all cursor-pointer">
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center mb-4">
                <Trophy className="w-5 h-5 text-green-400" />
              </div>
              <h4 className="font-bold text-white mb-2">Earned XP</h4>
              <p className="text-sm text-gray-400">+50 XP awarded</p>
            </GlassCard>
            <GlassCard className="p-6 hover:border-blue-500/50 transition-all cursor-pointer">
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center mb-4">
                <AlertTriangle className="w-5 h-5 text-purple-400" />
              </div>
              <h4 className="font-bold text-white mb-2">Review Concepts</h4>
              <p className="text-sm text-gray-400">Matching & Layout</p>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
