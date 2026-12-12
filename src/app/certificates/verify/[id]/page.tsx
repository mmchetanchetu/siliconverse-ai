import { db } from '@/lib/db';
import { Award, CheckCircle, ExternalLink, Mail } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface VerifyPageProps {
  params: { id: string };
}

const VerifyPage = async ({ params }: VerifyPageProps) => {
  const cert = await db.certification.findUnique({
    where: { id: params.id },
    include: { domain: true, user: true },
  });

  if (!cert) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <GlassCard className="p-12 text-center">
          <Award className="w-16 h-16 mx-auto text-red-500 mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Certificate Not Found</h1>
          <p className="text-gray-400">This certificate does not exist or has been revoked.</p>
        </GlassCard>
      </div>
    );
  }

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
              <div className="flex items-center gap-1 mt-1">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="text-xs text-green-400 font-medium">Authentic</span>
              </div>
            </div>
          </div>

          <h1 className="text-3xl font-bold text-white mb-2">{cert.certificationType}</h1>
          <h2 className="text-xl font-semibold text-gray-300 mb-6">{cert.domain?.name || 'General'} Certification</h2>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="p-4 bg-navy-800/50 rounded-lg border border-white/10">
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Recipient</div>
              <div className="font-medium text-white">{cert.user?.name || 'Unknown'}</div>
              <div className="text-sm text-gray-400 mt-1">{cert.user?.email || ''}</div>
            </div>
            <div className="p-4 bg-navy-800/50 rounded-lg border border-white/10">
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Domain</div>
              <div className="font-medium text-white">{cert.domain?.name || 'General'}</div>
              <div className="text-sm text-gray-400 mt-1">{cert.certificationType}</div>
            </div>
          </div>

          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Issued On</div>
              <div className="font-medium text-white">{new Date(cert.issuedAt).toLocaleDateString()}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-gray-500 uppercase mb-1">Certificate ID</div>
              <div className="font-mono text-sm text-blue-400">{cert.id}</div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-8">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-blue-400" />
              <span className="text-sm text-gray-300">
                Verify this certificate at: <span className="text-blue-400 underline">siliconverse.ai/verify/{cert.id}</span>
              </span>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};

export default VerifyPage;

// Helper component (inline since GlassCard import path may differ)
function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-xl border border-white/10 bg-navy-800/50 backdrop-blur-md p-6 shadow-lg ${className}`}>
      {children}
    </div>
  );
}
