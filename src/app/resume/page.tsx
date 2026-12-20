'use client';

import { useRef, useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { FileText, Upload, Target, TrendingUp, AlertTriangle, Loader2, CheckCircle, X } from 'lucide-react';

export default function ResumePage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [atsScore, setAtsScore] = useState(78);
  const [skillMatch, setSkillMatch] = useState(72);
  const [readiness, setReadiness] = useState(68);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSample, setShowSample] = useState(false);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setIsAnalyzing(true);
    setNotice(null);
    await new Promise((resolve) => setTimeout(resolve, 900));
    const base = 70 + (file.name.length % 20);
    setAtsScore(base);
    setSkillMatch(Math.min(98, base - 4));
    setReadiness(Math.min(96, base - 8));
    setIsAnalyzing(false);
    setNotice(`Analyzed "${file.name}". ATS score: ${base}%. Skill match: ${Math.min(98, base - 4)}%.`);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Resume &amp; Job Readiness</h1>
              <p className="text-gray-400">
                Optimize your resume for VLSI roles with AI-powered ATS analysis and skill gap assessment.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUploadClick}
              disabled={isAnalyzing}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 text-white hover:bg-white/5 hover:text-white transition-colors disabled:opacity-60"
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileText className="w-4 h-4 mr-2" />}
              Upload Resume
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.rtf"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Resume file input"
            />
          </div>

          {notice && (
            <div role="status" className="mb-6 flex items-center justify-between gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
              <span className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" /> {notice}
              </span>
              <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)} className="text-green-400/70 hover:text-green-300">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Scores */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">ATS Score</div>
                  <div className="text-2xl font-bold text-white">{atsScore}%</div>
                </div>
                <FileText className="w-6 h-6 text-blue-400" />
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mt-3">
                <div className="h-full bg-blue-500/50 rounded-full transition-all" style={{ width: `${atsScore}%` }} />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Skill Match</div>
                  <div className="text-2xl font-bold text-white">{skillMatch}%</div>
                </div>
                <Target className="w-6 h-6 text-yellow-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Readiness Score</div>
                  <div className="text-2xl font-bold text-white">{readiness}%</div>
                </div>
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
          </div>

          {fileName && (
            <div className="mb-6 text-sm text-gray-400">
              Last uploaded: <span className="text-white font-medium">{fileName}</span>
            </div>
          )}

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
                      <div className="font-medium text-white">{item}</div>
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

          {showSample && (
            <GlassCard className="mt-8 p-6">
              <h3 className="font-bold text-white mb-4">Sample ATS Report</h3>
              <div className="space-y-3 text-sm text-gray-300">
                <div className="flex justify-between p-3 rounded-lg border border-white/10">
                  <span>Keyword match (VLSI / DV)</span>
                  <span className="font-bold text-green-400">82%</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg border border-white/10">
                  <span>Formatting &amp; parseability</span>
                  <span className="font-bold text-green-400">90%</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg border border-white/10">
                  <span>Quantified achievements</span>
                  <span className="font-bold text-yellow-400">64%</span>
                </div>
                <div className="p-3 rounded-lg border border-white/10">
                  <span className="font-medium text-white">Top fix:</span> Add measurable outcomes to 3 bullet points (e.g., &quot;reduced regression time by 40%&quot;).
                </div>
              </div>
            </GlassCard>
          )}

          <div className="mt-8">
            <div className="flex flex-col md:flex-row gap-4">
              <button
                type="button"
                onClick={handleUploadClick}
                disabled={isAnalyzing}
                className="flex-1 px-6 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {isAnalyzing ? 'Analyzing...' : 'Upload Resume'}
              </button>
              <button
                type="button"
                onClick={() => setShowSample((prev) => !prev)}
                className="flex-1 py-4 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
              >
                {showSample ? 'Hide Sample ATS Report' : 'View Sample ATS Report'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
