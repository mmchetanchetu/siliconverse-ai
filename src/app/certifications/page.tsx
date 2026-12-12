'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Award, Certificate, CheckCircle, Document, ArrowRight, Shield } from 'lucide-react';

interface Certification {
  id: string;
  title: string;
  domain: string;
  type: 'learning' | 'interview' | 'skill_assessment';
  issued_at: string;
  valid_until: string | null;
  certificate_url: string | null;
  verified: boolean;
}

const CERTIFICATIONS: Certification[] = [
  {
    id: '1',
    title: 'Design Verification Fundamentals',
    domain: 'Design Verification',
    type: 'learning',
    issued_at: '2024-11-15',
    valid_until: null,
    certificate_url: '/certs/dv-fundamentals.pdf',
    verified: true,
  },
  {
    id: '2',
    title: 'UVM Methodology Mastery',
    domain: 'Design Verification',
    type: 'interview',
    issued_at: '2024-10-20',
    valid_until: null,
    certificate_url: '/certs/uvm-methodology.pdf',
    verified: true,
  },
  {
    id: '3',
    title: 'STA Mastery',
    domain: 'STA',
    type: 'skill_assessment',
    issued_at: '2024-09-05',
    valid_until: null,
    certificate_url: '/certs/sta-mastery.pdf',
    verified: true,
  },
  {
    id: '4',
    title: 'Physical Design Fundamentals',
    domain: 'Physical Design',
    type: 'learning',
    issued_at: '2024-08-10',
    valid_until: null,
    certificate_url: '/certs/pd-fundamentals.pdf',
    verified: true,
  },
  {
    id: '5',
    title: 'Analog Layout Essentials',
    domain: 'Analog Layout',
    type: 'skill_assessment',
    issued_at: '2024-07-22',
    valid_until: '2025-07-22',
    certificate_url: '/certs/analog-layout.pdf',
    verified: true,
  },
];

const domainColors: Record<string, string> = {
  'Design Verification': '#38bdf8',
  'RTL Design': '#0ea5e9',
  'Physical Design': '#4ade80',
  'Analog Layout': '#38bdf8',
  'Analog Design': '#38bdf8',
  'Digital Design': '#0ea5e9',
  STA: '#0ea5e9',
  DFT: '#4ade80',
  FPGA: '#38bdf8',
  'Embedded Systems': '#4ade80',
  'Computer Architecture': '#0ea5e9',
  'SoC Design': '#38bdf8',
  'Low Power Verification': '#4ade80',
  'Emulation & Prototyping': '#0ea5e9',
  'Linux & Scripting for VLSI': '#4ade80',
  'Python Automation for VLSI': '#38bdf8',
  'AI for Semiconductor Engineering': '#4ade80',
};

export default function CertificationsPage() {
  const [filter, setFilter] = useState('all');

  const filtered = certifications.filter(
    (c) => filter === 'all' || c.type === filter
  );

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Certifications</h1>
              <p className="text-gray-400">
                Earn, manage, and verify your VLSI certifications. Showcase your expertise to employers.
              </p>
            </div>
            <button
              className="flex items-center gap-2 px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all"
            >
              <Document className="w-4 h-4 mr-2" />
              Request Certification
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Certifications</div>
                  <div className="text-2xl font-bold text-white">{certifications.length}</div>
                </div>
                <Award className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Learning Certs</div>
                  <div className="text-2xl font-bold text-white mt-1">{certifications.filter(c => c.type === 'learning').length}</div>
                </div>
                <Document className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Interview Certs</div>
                  <div className="text-2xl font-bold text-white mt-1">{certifications.filter(c => c.type === 'interview').length}</div>
                </div>
                <Star className="w-6 h-6 text-yellow-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Skill Assessments</div>
                  <div className="text-2xl font-bold text-white mt-1">{certifications.filter(c => c.type === 'skill_assessment').length}</div>
                </div>
                <CheckCircle className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
          </div>

          {/* Filters */}
          <div className="flex gap-2 mb-8">
            {['all', 'learning', 'interview', 'skill_assessment'].map((t) => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  filter === t
                    ? 'bg-blue-500 text-navy-900'
                    : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
                }`}
              >
                {t.charAt(0).toUpperCase() + t.slice(1).replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Certifications Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((cert) => (
              <GlassCard key={cert.id} className="p-6 hover:border-blue-500/50 transition-all cursor-pointer group">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-lg mb-2">{cert.title}</h3>
                    <span className={`px-2 py-1 rounded text-xs font-bold ${
                      domainColors[cert.domain]
                    }`}>
                      {cert.domain}
                    </span>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs ${
                    cert.certification_type === 'learning' ? 'text-green-400 bg-green-500/10 border border-green-500/20' :
                    cert.certification_type === 'interview' ? 'text-blue-400 bg-blue-500/10 border border-blue-500/20' :
                      'text-purple-400 bg-purple-500/10 border border-purple-500/20'
                  }`}>
                    {cert.certification_type.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex justify-between items-center mb-4">
                  <div className="text-sm text-gray-400">
                    <span className="font-medium text-white">Issued:</div>
                    <span className="ml-1">{new Date(cert.issued_at).toLocaleDateString()}</span>
                  </div>
                  <span className="text-xs text-gray-500">
                    {cert.valid_until ? `Expires: ${new Date(cert.valid_until).toLocaleDateString()}` : 'Lifetime'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-all"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </button>
                  <button
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-blue-300 transition-colors"
                  >
                    <VerifyIcon className="w-4 h-4 mr-2" />
                    Verify
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Empty State */}
          {filtered.length === 0 && (
            <GlassCard className="p-16 text-center">
              <Award className="w-16 h-12 mx-auto text-gray-700 mb-4" />
              <h3 className="font-bold text-xl mb-2">No Certifications Yet</h3>
              <p className="text-gray-400 mb-6">
                Complete learning milestones, interviews, or skill assessments to earn your first certificate.
              </p>
              <button
                className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all"
              >
                <Document className="w-4 h-4 mr-2" />
                Start Learning
              </button>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}

function VerifyIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

