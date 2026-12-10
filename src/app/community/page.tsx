'use client';

import { useEffect, useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { MessageCircle, Users, Award } from 'lucide.react';

export default function CommunityPage() {
  const [posts, setPosts] = useState<any[]>([]);
  useEffect(() => {
    fetch('/api/community/posts', { cache: 'no-store' }).then(r => r.json()).then(d => setPosts(d || []));
  }, []);

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Community</h1>
          <GlassCard className="p-6 mb-8">
            <div className="flex items-start gap-4"><div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400"><Users className="w-5 h-5" /></div><div className="flex-1"><input type="text" placeholder="Ask a question or share a resource..." className="w-full bg-transparent text-white border-b border-white/10 focus:border-blue-500 outline-none pb-2" /><div className="flex items-center gap-4 mt-3 text-xs text-gray-500"><span className="flex items-center gap-1">Design Verification</span><button className="text-blue-400 hover:text-blue-300">Post</button></div></div></div>
          </GlassCard>
          <div className="space-y-4">
            {posts.map((p) => (
              <GlassCard key={p.id} className="p-6 hover:border-white/20 transition-all group">
                <div className="flex items-start justify-between mb-3"><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-xs font-bold">{p.user?.name?.charAt(0) || '?'}</div><div><div className="font-medium text-white">{p.user?.name || 'Anonymous'}</div><div className="text-xs text-gray-500">{p.createdAt}</div></div></div><span className="text-xs px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20">{p.domain?.name || ''}</span></div>
                <div className="flex items-center gap-2 mb-3"><span className="text-xs font-medium text-gray-400"><MessageCircle className="w-3 h-3 mr-1" /> {p.postType}</span></div>
                <h3 className="font-semibold text-lg mb-2">{p.title}</h3>
                <p className="text-gray-300 mb-4 line-clamp-2">{p.body || ''}</p>
                <div className="flex items-center justify-between text-xs text-gray-500"><div className="flex items-center gap-2"><span className="text-green-400">▲ {p.reputationScore}</span><span>{p.commentCount} comments</span></div><div className="flex items-center gap-2 text-gray-400 hover:text-white">👍 💬 🔖</div></div>
              </GlassCard>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
