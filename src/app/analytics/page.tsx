'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';
import { Flame, Target, TrendingUp, AlertTriangle, Rocket, Loader2, CheckCircle } from 'lucide-react';

const SKILL_DATA = [
  { domain: 'Design Verification', score: 85 },
  { domain: 'RTL Design', score: 72 },
  { domain: 'Physical Design', score: 58 },
  { domain: 'STA', score: 45 },
  { domain: 'Analog', score: 30 },
  { domain: 'DFT', score: 25 },
];

const RECENT_INTERVIEWS = [
  { id: '1', company: 'NVIDIA', domain: 'Design Verification', score: 87, date: '2 days ago' },
  { id: '2', company: 'Intel', domain: 'RTL Design', score: 76, date: '1 week ago' },
  { id: '3', company: 'AMD', domain: 'Physical Design', score: 64, date: '2 weeks ago' },
  { id: '4', company: 'Qualcomm', domain: 'Analog Layout', score: 58, date: '3 weeks ago' },
];

const WEAK_AREAS = [
  { domain: 'Formal Verification', currentScore: 32, targetScore: 80, recommendation: 'Study UVM formal verification methodology and complete 3 UVM formal practice interviews' },
  { domain: 'STA', currentScore: 45, targetScore: 75, recommendation: 'Complete STA timing analysis course and complete 5 timing closure exercises' },
  { domain: 'DFT', currentScore: 25, targetScore: 60, recommendation: 'Complete DFT fundamentals course and complete 2 scan chain design exercises' },
];

const INITIAL_RECOMMENDATIONS = [
  'Complete UVM verification roadmap to improve DV skills from 85% to 90%+',
  'Take 3 more STA mock interviews to improve timing analysis skills',
  'Complete Analog Layout common centroid module to improve matching skills',
];

export default function AnalyticsPage() {
  const [recommendations, setRecommendations] = useState<string[]>(INITIAL_RECOMMENDATIONS);
  const [recLoading, setRecLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleExport = () => {
    const rows: string[][] = [['Section', 'Metric', 'Value']];
    SKILL_DATA.forEach((s) => rows.push(['Skill', s.domain, `${s.score}%`]));
    RECENT_INTERVIEWS.forEach((i) => rows.push(['Interview', `${i.company} - ${i.domain}`, `${i.score}/100 (${i.date})`]));
    WEAK_AREAS.forEach((w) => rows.push(['Weak Area', w.domain, `${w.currentScore}% (target ${w.targetScore}%)`]));
    recommendations.forEach((r, i) => rows.push(['Recommendation', `#${i + 1}`, r]));

    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siliconverse-analytics-report.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setNotice('Analytics report exported as CSV.');
  };

  const handleGetRecommendations = async () => {
    if (recLoading) return;
    setRecLoading(true);
    setNotice(null);
    await new Promise((resolve) => setTimeout(resolve, 700));
    const weakest = WEAK_AREAS[0];
    const fresh = `Focus on ${weakest.domain} (${weakest.currentScore}% → target ${weakest.targetScore}%): ${weakest.recommendation}`;
    setRecommendations((prev) => (prev.includes(fresh) ? prev : [fresh, ...prev]));
    setRecLoading(false);
    setNotice('Fresh AI recommendations generated based on your weakest areas.');
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Progress Analytics</h1>
              <p className="text-gray-400">
                Track your learning progress, identify weak areas, and get AI-powered recommendations to improve your VLSI skills.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors flex items-center"
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                Export Report
              </button>
              <button
                type="button"
                onClick={handleGetRecommendations}
                disabled={recLoading}
                className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2 disabled:opacity-60 disabled:hover:scale-100"
              >
                {recLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                {recLoading ? 'Generating...' : 'Get AI Recommendations'}
              </button>
            </div>
          </div>

          {notice && (
            <div role="status" className="mb-6 flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" /> {notice}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Overall Skill Score</div>
                  <div className="text-2xl font-bold text-white">78%</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Top Domain</div>
                  <div className="text-2xl font-bold text-white">Design Verification</div>
                </div>
                <Target className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Weakest Domain</div>
                  <div className="text-2xl font-bold text-white">DFT</div>
                </div>
                <AlertTriangle className="w-6 h-6 text-red-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Learning Streak</div>
                  <div className="text-2xl font-bold text-white">14 days</div>
                </div>
                <Flame className="w-6 h-6 text-orange-400" />
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <GlassCard className="lg:col-span-2 p-6">
              <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-400" />
                Skill Radar
              </h3>
              <div className="h-[300px]">
                <SkillRadar data={SKILL_DATA} />
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-2 p-6">
              <h3 className="font-bold text-white mb-6 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                Weak Areas
              </h3>
              <div className="space-y-3">
                {WEAK_AREAS.map((area) => (
                  <div key={area.domain}>
                    <div className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                      <div className="flex-1">
                        <div className="font-medium text-white">{area.domain}</div>
                        <div className="text-xs text-gray-400">Target: {area.targetScore}%</div>
                      </div>
                      <span className="text-xs font-bold">{area.currentScore}</span>
                    </div>
                    <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-1 mt-1">
                      <div className="h-full bg-red-500/40 rounded-full" style={{ width: `${area.currentScore}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <h3 className="font-bold text-white mb-6 flex items-center gap-2">
                <Rocket className="w-5 h-5 text-blue-400" />
                AI Recommendations
              </h3>
              <div className="space-y-3">
                {recommendations.map((rec, i) => (
                  <div key={`${i}-${rec.slice(0, 20)}`} className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                    <span className="text-xs font-bold text-blue-400 mt-0.5">💡</span>
                    <div className="flex-1 text-sm text-gray-300">{rec}</div>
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
