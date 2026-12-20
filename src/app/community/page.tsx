'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search, MessageCircle, Users, Award, TrendingUp, CheckCircle } from 'lucide-react';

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
  bookmarked?: boolean;
}

const POST_TYPES = [
  { id: 'question', label: 'Question', icon: MessageCircle },
  { id: 'answer', label: 'Answer', icon: MessageCircle },
  { id: 'note', label: 'Note', icon: Users },
  { id: 'resource', label: 'Resource', icon: TrendingUp },
  { id: 'interview_experience', label: 'Interview Experience', icon: Award },
];

const INITIAL_POSTS: Post[] = [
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
];

export default function CommunityPage() {
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS);
  const [postTypeFilter, setPostTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const filteredPosts = posts.filter((post) => {
    const matchesType = postTypeFilter === 'all' || post.postType === postTypeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      post.title.toLowerCase().includes(q) ||
      post.body.toLowerCase().includes(q) ||
      post.domain.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const clearFilters = () => {
    setPostTypeFilter('all');
    setSearchQuery('');
  };

  const toggleUpvote = (id: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, upvoted: !p.upvoted, reputationScore: p.reputationScore + (p.upvoted ? -1 : 1) }
          : p
      )
    );
  };

  const toggleBookmark = (id: string) => {
    const post = posts.find((p) => p.id === id);
    if (!post) return;
    const saved = !post.bookmarked;
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, bookmarked: saved } : p)));
    setNotice(saved ? 'Post saved to your bookmarks.' : 'Post removed from your bookmarks.');
  };

  const toggleComments = (id: string) => {
    setOpenComments((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const submitComment = (id: string) => {
    const text = (commentDrafts[id] || '').trim();
    if (!text) return;
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, commentCount: p.commentCount + 1 } : p)));
    setCommentDrafts((prev) => ({ ...prev, [id]: '' }));
    setOpenComments((prev) => ({ ...prev, [id]: false }));
    setNotice('Comment posted.');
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
              <h1 className="text-3xl font-bold mb-2">Community</h1>
              <p className="text-gray-400">Ask questions, share knowledge, and grow with fellow VLSI engineers.</p>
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

          {notice && (
            <div role="status" className="mb-6 flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" /> {notice}
            </div>
          )}

          {/* Post Type Filters */}
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              type="button"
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
                type="button"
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
                  <span className="text-xs font-bold text-gray-500 uppercase">{post.postType.replace('_', ' ')}</span>
                </div>
                <h3 className="font-bold text-lg mb-2">{post.title}</h3>
                <p className="text-gray-300 mb-4 line-clamp-2">{post.body}</p>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label={`Upvote ${post.title}`}
                      aria-pressed={!!post.upvoted}
                      onClick={() => toggleUpvote(post.id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                        post.upvoted ? 'text-green-300 bg-green-500/10' : 'text-green-400 hover:bg-white/5'
                      }`}
                    >
                      ▲ {post.reputationScore}
                    </button>
                    <span className="text-gray-400">{post.commentCount} comments</span>
                  </div>
                  <div className="flex gap-1 text-gray-400">
                    <button
                      type="button"
                      aria-label={`Bookmark ${post.title}`}
                      aria-pressed={!!post.bookmarked}
                      onClick={() => toggleBookmark(post.id)}
                      className={`px-2 py-1 rounded hover:bg-white/5 ${post.bookmarked ? 'text-blue-400 bg-blue-500/10' : 'hover:text-blue-400'}`}
                    >
                      {post.bookmarked ? '🔖 Saved' : '🔖'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Comment on ${post.title}`}
                      onClick={() => toggleComments(post.id)}
                      className="px-2 py-1 rounded hover:bg-white/5 hover:text-blue-400"
                    >
                      💬
                    </button>
                  </div>
                </div>

                {openComments[post.id] && (
                  <div className="mt-4 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitComment(post.id);
                      }}
                      placeholder="Write a comment..."
                      aria-label={`Comment text for ${post.title}`}
                      className="flex-1 px-3 py-2 rounded-lg border border-white/10 bg-navy-800 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => submitComment(post.id)}
                      disabled={!(commentDrafts[post.id] || '').trim()}
                      className="px-4 py-2 rounded-lg bg-gradient-electric text-navy-900 font-bold text-sm disabled:opacity-50"
                    >
                      Post Comment
                    </button>
                  </div>
                )}
              </GlassCard>
            ))}
          </div>

          {/* Empty State */}
          {filteredPosts.length === 0 && (
            <GlassCard className="p-16 text-center">
              <Search className="w-12 h-12 mx-auto text-gray-700 mb-4" />
              <h3 className="font-bold text-xl mb-2">No posts found</h3>
              <p className="text-gray-400 mb-6">Try adjusting your search or filter criteria.</p>
              <button
                type="button"
                onClick={clearFilters}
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
