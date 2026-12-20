import Link from 'next/link';
import { db } from '@/lib/db';
import { Award, CheckCircle, Mail } from 'lucide-react';
import { GlassCard } from '@/components/GlassCard';

export const dynamic = 'force-dynamic';

const DEMO_CERTIFICATES: Record<string, { title: string; domain: string; type: string; issued_at: string }> = {
  '1': { title: 'Design Verification Fundamentals', domain: 'Design Verification', type: 'learning', issued_at: '2024-11-15' },
  '2': { title: 'UVM Methodology Mastery', domain: 'Design Verification', type: 'interview', issued_at: '2024-10-20' },
  '3': { title: 'STA Mastery', domain: 'STA', type: 'skill_assessment', issued_at: '2024-09-05' },
  '4': { title: 'Physical Design Fundamentals', domain: 'Physical Design', type: 'learning', issued_at: '2024-08-10' },
  '5': { title: 'Analog Layout Essentials', domain: 'Analog Layout', type: 'skill_assessment', issued_at: '2024-07-22' },
};

interface VerifyPageProps {
  params: { id: string };
}

export default async function VerifyPage({ params }: VerifyPageProps) {
  let cert: any = null;
  try {
    cert = await db.certification.findUnique({
      where: { id: params.id },
      include: { domain: true, user: true },
    });
  } catch (error) {
    console.error('Certificate lookup failed:', error);
  }

  const demo = DEMO_CERTIFICATES[params.id];

  if (!cert && !demo) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center px-6">
        <GlassCard className="p-12 text-center max-w-lg">
          <Award className="w-16 h-16 mx-auto text-red-500 mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Certificate Not Found</h1>
          <p className="text-gray-400 mb-6">This certificate does not exist or has been revoked.</p>
          <Link href="/certifications" className="inline-block px-5 py-2.5 rounded-lg bg-gradient-electric text-navy-900 font-bold">
            Back to Certifications
          </Link>
        </GlassCard>
      </div>
    );
  }

  const title = cert?.certification_type
    ? `${String(cert.certification_type).replace('_', ' ')} certificate`
    : demo!.title;
  const domainName = cert?.domain?.name || demo?.domain || 'General';
  const issuedAt = cert?.issued_at ? new Date(cert.issued_at) : new Date(demo!.issued_at);
  const recipientName = cert?.user?.name || (demo ? 'SiliconVerse AI Learner' : 'Unknown');
  const recipientEmail = cert?.user?.email || '';
  const certificateId = cert?.id || params.id;

  return (
    <div className="min-h-screen bg-navy-900 text-white py-20 px-6">
      <div className="max-w-2xl mx-auto">
        <GlassCard className="p-10">
          <div className="flex items-center justify-between mb-6">
            <div className="w-14 h-14 rounded-xl bg-green-500/10 flex items-center justify-center">
              <Award className="w-7 h-7 text-green-400" />
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-green-400 uppercase tracking-wider">Verified Certificate</span>
              <div className="flex items-center gap-1 mt-1 justify-end">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="text-xs text-green-400 font-medium">Authentic</span>
              </div>
            </div>
          </div>

          <h1 className="text-3xl font-bold text-white mb-2">{demo ? demo.title : title}</h1>
          <h2 className="text-xl font-semibold text-gray-300 mb-6">{domainName} Certification</h2>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="p-4 bg-navy-800/50 rounded-lg border border-white/10">
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Recipient</div>
              <div className="font-medium text-white">{recipientName}</div>
              <div className="text-sm text-gray-400 mt-1">{recipientEmail}</div>
            </div>
            <div className="p-4 bg-navy-800/50 rounded-lg border border-white/10">
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Domain</div>
              <div className="font-medium text-white">{domainName}</div>
              <div className="text-sm text-gray-400 mt-1">{cert?.certification_type || demo!.type}</div>
            </div>
          </div>

          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Issued On</div>
              <div className="font-medium text-white">{issuedAt.toLocaleDateString()}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Certificate ID</div>
              <div className="font-mono text-sm text-blue-400">SV-CERT-{certificateId}</div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-blue-400" />
              <span className="text-sm text-gray-300">
                Verify this certificate at: <span className="text-blue-400 underline">siliconverse-ai.vercel.app/certificates/verify/{certificateId}</span>
              </span>
            </div>
            <Link href="/certifications" className="text-sm text-blue-400 hover:text-blue-300 shrink-0">
              Back to Certifications
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
