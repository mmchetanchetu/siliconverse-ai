'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { FileText, Upload, Target, TrendingUp, AlertTriangle } from 'lucide-react';

export default function ResumePage() {
  const [atsScore, setAtsScore] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Resume & Job Readiness</h3>
              <p className="text-gray-400">
                Optimize your resume for VLSI roles with AI-powered ATS analysis and skill gap assessment.
              </p>
            </div>
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 text-white hover:bg-white/5 hover:text-white transition-colors"
            >
              <Document className="w-4 h-4 mr-2" />
              Upload Resume
            </button>
          </div>

          {/* Scores */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">ATS Score</div>
                  <div className="text-2xl font-bold text-white">78%</div>
                </div>
                <Document className="w-6 h-6 text-blue-400" />
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mt-3">
                <div className="h-full bg-blue-500/30 rounded-full" style={{ width: '78%' }} />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Skill Match</div>
                  <div className="text-2xl font-bold text-white">72%</div>
                </div>
                <Target className="w-6 h-6 text-yellow-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Readiness Score</div>
                  <div className="text-2xl font-bold text-white">68%</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <GlassCard className="p-6">
              <h3 className="font-bold text-white mb-6">Missing Skills</h3>
              <div className="space-y-3">
                {[
                  'UVM Register Model (RAL)',
                  'Assertion-Based Verification (SVA)',
                  'Physical Design Signoff',
                  'Low Power Verification (UPF)',
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                    <div className="w-6 h-8 rounded-lg flex items-center justify-center text-red-400 bg-red-500/10">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">{area}</div>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <h3 className="font-bold text-white mb-6">Strong Areas</h3>
              <div className="space-y-3">
                {['SystemVerilog', 'RTL Design', 'Python Automation', 'Linux Scripting'].map((area, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-white/10">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-green-400 bg-green-500/10">
                      <span className="text-xs font-bold">{i + 1}</span>
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">{area}</div>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          <div className="mt-8">
            <div className="flex flex-col md:flex-row gap-4">
              <button className="flex-1 px-6 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2">
                <Upload className="w-4 h-4 mr-2" />
                Upload Resume
              </button>
              <button className="flex-1 py-4 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
                View Sample ATS Report
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

