'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Award, CheckCircle, Donut, Download, X, FileText } from 'lucide-react';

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
    valid_until: '2027-07-22',
    certificate_url: '/certs/analog-layout.pdf',
    verified: true,
  },
];

const domainColors: Record<string, string> = {
  'Design Verification': 'text-sky-400 bg-sky-500/10 border border-sky-500/20',
  'RTL Design': 'text-sky-400 bg-sky-500/10 border border-sky-500/20',
  'Physical Design': 'text-green-400 bg-green-500/10 border border-green-500/20',
  'Analog Layout': 'text-sky-400 bg-sky-500/10 border border-sky-500/20',
  STA: 'text-sky-400 bg-sky-500/10 border border-sky-500/20',
  DFT: 'text-green-400 bg-green-500/10 border border-green-500/20',
};

// Deterministic date formatting so server-prerendered HTML matches the browser
// (avoids locale/timezone hydration mismatches).
function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function buildCertificateHtml(cert: Certification) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${cert.title} — SiliconVerse AI Certificate</title>
<style>
  body { font-family: Georgia, serif; background: #0b1220; color: #e5e7eb; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; padding: 24px; }
  .cert { max-width: 760px; width: 100%; background: #111a2e; border: 2px solid #38bdf8; border-radius: 16px; padding: 48px; text-align: center; }
  h1 { font-size: 16px; letter-spacing: 4px; text-transform: uppercase; color: #38bdf8; margin: 0 0 24px; }
  h2 { font-size: 34px; margin: 0 0 8px; color: #fff; }
  p { color: #9ca3af; line-height: 1.6; }
  .domain { color: #38bdf8; font-size: 20px; font-weight: bold; margin: 16px 0 28px; }
  .meta { display: flex; justify-content: space-between; border-top: 1px solid #1f2937; padding-top: 20px; margin-top: 32px; font-size: 13px; text-align: left; }
  .id { font-family: Consolas, monospace; color: #38bdf8; }
</style>
</head>
<body>
  <div class="cert">
    <h1>SiliconVerse AI — Verified Certificate</h1>
    <h2>${cert.title}</h2>
    <div class="domain">${cert.domain}</div>
    <p>This certifies that the holder has successfully completed the requirements for<br/><strong>${cert.title}</strong> (${cert.type.replace('_', ' ')}).</p>
    <div class="meta">
      <div><strong>Issued</strong><br/>${formatDate(cert.issued_at)}</div>
      <div><strong>Valid Until</strong><br/>${cert.valid_until ? formatDate(cert.valid_until) : 'Lifetime'}</div>
      <div><strong>Certificate ID</strong><br/><span class="id">SV-CERT-${cert.id}</span></div>
    </div>
  </div>
</body>
</html>`;
}

export default function CertificationsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState('all');
  const [requestOpen, setRequestOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = CERTIFICATIONS.filter((c) => filter === 'all' || c.type === filter);

  const handleDownload = (cert: Certification) => {
    const blob = new Blob([buildCertificateHtml(cert)], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siliconverse-certificate-${cert.id}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setNotice(`Certificate "${cert.title}" downloaded.`);
  };

  const handleVerify = (cert: Certification) => {
    router.push(`/certificates/verify/${cert.id}`);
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
              <h1 className="text-3xl font-bold mb-2">Certifications</h1>
              <p className="text-gray-400">
                Earn, manage, and verify your VLSI certifications. Showcase your expertise to employers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRequestOpen(true)}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all"
            >
              <Donut className="w-4 h-4 mr-2" />
              Request Certification
            </button>
          </div>

          {notice && (
            <div role="status" className="mb-6 flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" /> {notice}
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Certifications</div>
                  <div className="text-2xl font-bold text-white">{CERTIFICATIONS.length}</div>
                </div>
                <Award className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Learning Certs</div>
                  <div className="text-2xl font-bold text-white mt-1">{CERTIFICATIONS.filter((c) => c.type === 'learning').length}</div>
                </div>
                <Donut className="w-6 h-6 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Interview Certs</div>
                  <div className="text-2xl font-bold text-white mt-1">{CERTIFICATIONS.filter((c) => c.type === 'interview').length}</div>
                </div>
                <Award className="w-6 h-6 text-yellow-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Skill Assessments</div>
                  <div className="text-2xl font-bold text-white mt-1">{CERTIFICATIONS.filter((c) => c.type === 'skill_assessment').length}</div>
                </div>
                <CheckCircle className="w-6 h-6 text-green-400" />
              </div>
            </GlassCard>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-2 mb-8">
            {['all', 'learning', 'interview', 'skill_assessment'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilter(t)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  filter === t
                    ? 'bg-blue-500 text-navy-900'
                    : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
                }`}
              >
                {t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1).replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Certifications Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((cert) => (
              <GlassCard key={cert.id} className="p-6 hover:border-blue-500/50 transition-all group">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-lg mb-2">{cert.title}</h3>
                    <span className={`px-2 py-1 rounded text-xs font-bold ${domainColors[cert.domain] || 'text-gray-300 bg-white/10 border border-white/10'}`}>
                      {cert.domain}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-1 rounded text-xs ${
                      cert.type === 'learning'
                        ? 'text-green-400 bg-green-500/10 border border-green-500/20'
                        : cert.type === 'interview'
                        ? 'text-blue-400 bg-blue-500/10 border border-blue-500/20'
                        : 'text-purple-400 bg-purple-500/10 border border-purple-500/20'
                    }`}
                  >
                    {cert.type.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex justify-between items-center mb-4">
                  <div className="text-sm text-gray-400">
                    <span className="font-medium text-white">Issued:</span>
                    <span className="ml-1">{formatDate(cert.issued_at)}</span>
                  </div>
                  <span className="text-xs text-gray-500">
                    {cert.valid_until ? `Expires: ${formatDate(cert.valid_until)}` : 'Lifetime'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(cert)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-all"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerify(cert)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-white/5 hover:text-blue-300 transition-colors"
                  >
                    <VerifyIcon />
                    Verify
                  </button>
                </div>
              </GlassCard>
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
                type="button"
                onClick={() => router.push('/learning-hub')}
                className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all inline-flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                Start Learning
              </button>
            </GlassCard>
          )}
        </div>
      </div>

      {/* Request Certification modal */}
      {requestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setRequestOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label="Request Certification" className="relative z-10 w-full max-w-lg rounded-xl border border-white/10 bg-navy-800 p-8 shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-xl font-bold text-white">Request a Certification</h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setRequestOpen(false)}
                className="p-1 rounded text-gray-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-400 mb-4">
              SiliconVerse AI issues certifications automatically when you complete a learning roadmap, pass a mock interview, or finish a skill assessment.
            </p>
            <ul className="list-disc pl-5 text-sm text-gray-300 space-y-1 mb-6">
              <li>Complete all topics in a roadmap to earn a Learning certificate.</li>
              <li>Score 70+ in a mock interview to earn an Interview certificate.</li>
              <li>Finish a domain skill assessment to earn a Skill Assessment certificate.</li>
            </ul>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => router.push('/interviews')}
                className="flex-1 px-5 py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg"
              >
                Take a Mock Interview
              </button>
              <button
                type="button"
                onClick={() => router.push('/learning-hub')}
                className="flex-1 px-5 py-3 rounded-lg border border-white/10 text-white hover:bg-white/5"
              >
                Browse Learning Content
              </button>
            </div>
          </div>
        </div>
      )}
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
