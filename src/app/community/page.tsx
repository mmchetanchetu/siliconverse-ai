'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search, MessageCircle, Users, Award, TrendingUp, SearchIcon } from 'lucide-react';

interface Post {
  id: string;
  author: string;
  avatar: string;
  postType: 'question' | 'answer' | 'note' | 'resource' | 'interview_experience';
  domain: string;
  title: string;
  body: string;
  reputationScore: number;
  commentCount: number;
  time: string;
  upvoted?: boolean;
}

const POST_TYPES = [
  { id: 'question', label: 'Question', icon: MessageCircle },
  { id: 'answer', label: 'Answer', icon: MessageCircle },
  { id: 'note', label: 'Note', icon: Users },
  { id: 'resource', label: 'Resource', icon: TrendingUp },
  { id: 'interview_experience', label: 'Interview Experience', icon: Award },
];

export default function CommunityPage() {
  const [posts, setPosts] = useState<Post[]>([
    {
      id: '1',
      author: 'Sarah Chen',
      avatar: 'SC',
      postType: 'question',
      domain: 'Design Verification',
      title: 'How does UVM RAL backdoor access work?',
      body: 'Can someone explain the difference between frontdoor and backdoor access in UVM RAL? I am confused about when to use each.',
      reputationScore: 24,
      commentCount: 8,
      time: '2h ago',
    },
    {
      id: '2',
      author: 'Mike Rodriguez',
      avatar: 'MR',
      postType: 'interview_experience',
      domain: 'Design Verification',
      title: 'NVIDIA DV Interview Experience',
      body: 'Just finished my NVIDIA DV interview. Heavy focus on assertions, coverage, and CPU verification. Got an offer!',
      reputationScore: 156,
      commentCount: 24,
      time: '5h ago',
    },
    {
      id: '3',
      author: 'Priya Sharma',
      avatar: 'PS',
      postType: 'note',
      domain: 'STA',
      title: 'STA Setup/Hold Cheat Sheet',
      body: 'Key formulas and constraints for timing analysis...',
      reputationScore: 89,
      commentCount: 12,
      time: '1d ago',
    },
    {
      id: '4',
      author: 'Carlos Mendez',
      avatar: 'CM',
      postType: 'answer',
      domain: 'RTL Design',
      title: 'Re: CDC Synchronizer Design',
      body: 'Use double-flop synchronizers for async resets. Never rely on async reset release.',
      reputationScore: 45,
      commentCount: 3,
      time: '2d ago',
    },
  ]);

  const [postTypeFilter, setPostTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPosts = posts.filter((post) => {
    const matchesType = postTypeFilter === 'all' || post.postType === postTypeFilter;
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.body.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.domain.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Community</h1>
              <p className="text-gray-400">
                Ask questions, share knowledge, and grow with fellow VLSI engineers.
              </p>
            </div>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Search posts..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Post Type Filters */}
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              onClick={() => setPostTypeFilter('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                postTypeFilter === 'all'
                  ? 'bg-blue-500 text-navy-900'
                  : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
              }`}
            >
              All Posts
            </button>
            {POST_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => setPostTypeFilter(type.id)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  postTypeFilter === type.id
                    ? 'bg-blue-500 text-navy-900'
                    : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>

          {/* Posts List */}
          <div className="space-y-4">
            {filteredPosts.map((post) => (
              <GlassCard key={post.id} className="p-6 hover:border-white/20 transition-all group">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-sm font-bold">
                      {post.avatar}
                    </div>
                    <div>
                      <div className="font-medium text-white">{post.author}</div>
                      <div className="text-xs text-gray-500">{post.time}</div>
                    </div>
                    <span className="text-xs font-bold text-blue-400 border border-blue-500/20 bg-blue-500/10 px-2 py-1 rounded">
                      {post.domain}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-gray-500 uppercase">{post.postType}</span>
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs font-medium text-gray-400">{post.postType}</span>
                </div>
                <h3 className="font-bold text-lg mb-2">{post.title}</h3>
                <p className="text-gray-300 mb-4 line-clamp-2">{post.body}</p>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-2">
                    <span className="text-green-400">▲ {post.reputationScore}</span>
                    <span className="text-gray-400">{post.commentCount} comments</span>
                  </div>
                  <div className="flex gap-2 text-gray-400 hover:text-white">
                    <span className="cursor-pointer hover:text-blue-400">👍</span>
                    <span className="cursor-pointer hover:text-blue-400">💬</span>
                    <span className="cursor-pointer hover:text-blue-400">🔖</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Empty State */}
          {filteredPosts.length === 0 && (
            <GlassCard className="p-16 text-center">
              <Search className="w-12 h-12 mx-auto text-gray-700 mb-4" />
              <h3 className="font-bold text-xl mb-2">No posts found</h3>
              <p className="text-gray-400 mb-6">Try adjusting your search or filter criteria.</p>
              <button
                className="px-6 py-2 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all"
              >
                Clear Filters
              </button>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}

