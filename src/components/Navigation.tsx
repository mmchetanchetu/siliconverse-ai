'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { Menu, X, GraduationCap, Briefcase, Users, BarChart3, Settings, Mic, Layout, Cpu, Search, FileText } from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: BarChart3 },
  { name: 'Learning Hub', href: '/learning-hub', icon: GraduationCap },
  { name: 'Design Verification', href: '/design-verification', icon: Cpu },
  { name: 'AI Assistant', href: '/ai-assistant', icon: GraduationCap },
  { name: 'Roadmaps', href: '/roadmaps', icon: Briefcase },
  { name: 'Interviews', href: '/interviews', icon: Mic },
  { name: 'Question Bank', href: '/question-bank', icon: GraduationCap },
  { name: 'Community', href: '/community', icon: Users },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Layout Playground', href: '/layout', icon: Layout },
  { name: 'Resume & Readiness', href: '/resume', icon: FileText },
];

export function Navigation() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setOpen((prev) => !prev);
    window.addEventListener('sv:toggle-navigation', toggle);
    return () => window.removeEventListener('sv:toggle-navigation', toggle);
  }, []);

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 bg-navy-900 border-r border-white/10 flex flex-col`}
      >
        <div className="flex items-center justify-between h-16 px-6 shrink-0">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-electric rounded-lg flex items-center justify-center">
              <span className="text-navy-900 font-bold text-xs">SV</span>
            </div>
            <span className="font-bold text-xl tracking-tighter">SiliconVerse</span>
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="lg:hidden p-1 text-gray-400 hover:text-white"
          >
            <X />
          </button>
        </div>
        <nav className="mt-4 px-3 space-y-1 flex-1 overflow-y-auto pb-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-300 transition-colors hover:bg-white/5 hover:text-blue-400"
              >
                <Icon className="w-5 h-5" /> {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="shrink-0 p-4 border-t border-white/10">
          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-white/5 hover:text-white"
          >
            <Settings className="w-5 h-5" /> Profile
          </Link>
        </div>
      </aside>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function Topbar({ user }: { user?: any }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [query, setQuery] = useState('');
  const currentUser = user ?? session?.user;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/question-bank?q=${encodeURIComponent(q)}` : '/question-bank');
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-white/10 bg-navy-900/80 backdrop-blur flex items-center justify-between px-6 lg:pl-72 lg:pr-8">
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={() => window.dispatchEvent(new Event('sv:toggle-navigation'))}
          className="lg:hidden p-2 text-gray-400 hover:text-white"
        >
          <Menu />
        </button>
        <form onSubmit={handleSearch} className="hidden lg:flex items-center gap-1" role="search">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search VLSI concepts..."
              aria-label="Search VLSI concepts"
              className="pl-9 pr-4 py-2 rounded-full border border-white/10 bg-navy-800 text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none w-64"
            />
          </div>
        </form>
      </div>
      <div className="flex items-center gap-4">
        {currentUser ? (
          <div className="flex items-center gap-3 pl-4 border-l border-white/10">
            <span className="text-sm text-gray-300">{currentUser.name || 'User'}</span>
            <img
              src={currentUser.image || 'https://api.dicebear.com/7.x/avataaars/svg?seed=SV'}
              alt="avatar"
              className="w-8 h-8 rounded-full border border-white/20"
            />
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/auth' })}
              className="text-xs text-gray-400 hover:text-white px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-white/30 transition-colors"
            >
              Sign out
            </button>
          </div>
        ) : (
          <Link href="/auth" className="px-4 py-2 text-sm text-blue-400 hover:text-blue-300">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
