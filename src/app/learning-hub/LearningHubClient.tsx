'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import {
  CheckCircle,
  ChevronRight,
  Circle,
  Clock,
  GraduationCap,
  Search,
  X,
} from 'lucide-react';
import {
  ALL_TOPICS,
  DEFAULT_DOMAIN,
  LEARNING_DOMAINS,
  getFlatTopic,
  getLearningDomain,
  getTopicsForDomain,
  searchTopics,
  topicKey,
} from '@/lib/learning-content';
import type { FlatTopic } from '@/lib/learning-content';
import { DIFFICULTY_BADGE, LessonDrawer } from '@/components/learning-hub/LessonDrawer';

type DifficultyFilter = 'all' | 'beginner' | 'intermediate' | 'advanced';

const DIFFICULTY_OPTIONS: Array<{ value: DifficultyFilter; label: string }> = [
  { value: 'all', label: 'All levels' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const LOCAL_PROGRESS_KEY = 'sv-learning-progress';

function buildLearningUrl(domainSlug: string, activeKey: string | null): string {
  const params = new URLSearchParams();
  let domain = domainSlug;
  let topicSlug: string | null = null;

  if (activeKey) {
    const separator = activeKey.indexOf(':');
    if (separator > 0) {
      domain = activeKey.slice(0, separator);
      topicSlug = activeKey.slice(separator + 1);
    }
  }

  if (domain && domain !== DEFAULT_DOMAIN) params.set('domain', domain);
  if (topicSlug) params.set('topic', topicSlug);
  const qs = params.toString();
  return qs ? `/learning-hub?${qs}` : '/learning-hub';
}

export default function LearningHubClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();

  // Initial state comes from the URL so deep links (?domain=…&topic=…) work.
  const [domainSlug, setDomainSlug] = useState<string>(() => {
    return getLearningDomain(searchParams.get('domain'))?.slug ?? DEFAULT_DOMAIN;
  });
  const [activeKey, setActiveKey] = useState<string | null>(() => {
    const initialDomain = getLearningDomain(searchParams.get('domain'))?.slug ?? DEFAULT_DOMAIN;
    const initialTopic = searchParams.get('topic');
    return initialTopic && getFlatTopic(initialDomain, initialTopic)
      ? topicKey(initialDomain, initialTopic)
      : null;
  });

  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all');

  // Progress state (server-backed when signed in, localStorage otherwise).
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [savingProgress, setSavingProgress] = useState(false);
  const [progressError, setProgressError] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const isSignedIn = sessionStatus === 'authenticated';

  // Keep state in sync if the URL changes from outside (browser back/forward,
  // sidebar "Learning Hub" link, etc.). Our own router.replace calls already
  // match the state, so this is a no-op for them.
  useEffect(() => {
    const urlDomain = getLearningDomain(searchParams.get('domain'))?.slug ?? DEFAULT_DOMAIN;
    const urlTopicParam = searchParams.get('topic');
    const urlTopicKey =
      urlTopicParam && getFlatTopic(urlDomain, urlTopicParam)
        ? topicKey(urlDomain, urlTopicParam)
        : null;
    setDomainSlug((current) => (current === urlDomain ? current : urlDomain));
    setActiveKey((current) => (current === urlTopicKey ? current : urlTopicKey));
  }, [searchParams]);

  // Load completed topics for the current user (or guest localStorage).
  useEffect(() => {
    if (sessionStatus === 'loading') return;
    let cancelled = false;

    (async () => {
      if (sessionStatus === 'authenticated') {
        try {
          const res = await fetch('/api/learning-hub/progress', { cache: 'no-store' });
          const json = await res.json().catch(() => null);
          if (!cancelled && res.ok && json?.success && Array.isArray(json.data?.completed)) {
            setCompleted(new Set<string>(json.data.completed.filter((v: unknown) => typeof v === 'string')));
          }
        } catch {
          // Keep whatever progress is in memory if the request fails.
        }
      } else {
        try {
          const raw = window.localStorage.getItem(LOCAL_PROGRESS_KEY);
          const parsed = raw ? JSON.parse(raw) : [];
          if (!cancelled && Array.isArray(parsed)) {
            setCompleted(new Set<string>(parsed.filter((v: unknown) => typeof v === 'string')));
          }
        } catch {
          // Ignore malformed localStorage data.
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionStatus]);

  const replaceUrl = useCallback(
    (nextDomain: string, nextKey: string | null) => {
      router.replace(buildLearningUrl(nextDomain, nextKey), { scroll: false });
    },
    [router]
  );

  const openTopic = useCallback(
    (topic: FlatTopic) => {
      const key = topicKey(topic.domainSlug, topic.slug);
      if (topic.domainSlug !== domainSlug) setDomainSlug(topic.domainSlug);
      setActiveKey(key);
      setAnnouncement('');
      setProgressError('');
      replaceUrl(topic.domainSlug, key);
    },
    [domainSlug, replaceUrl]
  );

  const closeLesson = useCallback(() => {
    setActiveKey(null);
    replaceUrl(domainSlug, null);
  }, [domainSlug, replaceUrl]);

  const selectDomain = useCallback(
    (slug: string) => {
      if (!getLearningDomain(slug)) return;
      setDomainSlug(slug);
      setActiveKey(null);
      setQuery('');
      setDifficulty('all');
      replaceUrl(slug, null);
    },
    [replaceUrl]
  );

  const toggleComplete = useCallback(
    async (topic: FlatTopic) => {
      const key = topicKey(topic.domainSlug, topic.slug);
      const wasCompleted = completed.has(key);
      const nextCompleted = !wasCompleted;

      const nextSet = new Set(completed);
      if (nextCompleted) nextSet.add(key);
      else nextSet.delete(key);
      setCompleted(nextSet);
      setProgressError('');
      setAnnouncement(
        nextCompleted ? `${topic.name} marked as complete.` : `${topic.name} marked as not complete.`
      );

      if (sessionStatus !== 'authenticated') {
        try {
          window.localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(Array.from(nextSet)));
        } catch {
          // localStorage may be unavailable (private mode) — progress stays in memory.
        }
        return;
      }

      setSavingProgress(true);
      try {
        const res = await fetch('/api/learning-hub/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            domain: topic.domainSlug,
            topicSlug: topic.slug,
            completed: nextCompleted,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.error?.message || 'Failed to save progress');
        }
      } catch {
        // Revert optimistic update.
        setCompleted((prev) => {
          const reverted = new Set(prev);
          if (wasCompleted) reverted.add(key);
          else reverted.delete(key);
          return reverted;
        });
        setProgressError('Could not save progress. Please check your connection and try again.');
        setAnnouncement('');
      } finally {
        setSavingProgress(false);
      }
    },
    [completed, sessionStatus]
  );

  const domain = getLearningDomain(domainSlug) ?? LEARNING_DOMAINS[0];
  const domainTopics = useMemo(() => getTopicsForDomain(domain.slug), [domain.slug]);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const results = useMemo(() => {
    if (isSearching) return searchTopics(trimmedQuery, difficulty);
    return difficulty === 'all'
      ? domainTopics
      : domainTopics.filter((t) => t.difficulty === difficulty);
  }, [isSearching, trimmedQuery, difficulty, domainTopics]);

  const activeTopic = useMemo(() => {
    if (!activeKey) return undefined;
    const separator = activeKey.indexOf(':');
    if (separator <= 0) return undefined;
    return getFlatTopic(activeKey.slice(0, separator), activeKey.slice(separator + 1));
  }, [activeKey]);

  const activeTopicList = activeTopic ? getTopicsForDomain(activeTopic.domainSlug) : [];
  const activeIndex = activeTopic
    ? activeTopicList.findIndex((t) => t.slug === activeTopic.slug)
    : -1;
  const prevTopic = activeIndex > 0 ? activeTopicList[activeIndex - 1] : undefined;
  const nextTopic =
    activeIndex >= 0 && activeIndex < activeTopicList.length - 1
      ? activeTopicList[activeIndex + 1]
      : undefined;

  const completedTotal = ALL_TOPICS.reduce(
    (count, topic) => count + (completed.has(topicKey(topic.domainSlug, topic.slug)) ? 1 : 0),
    0
  );
  const domainTopicsFor = (slug: string) => getTopicsForDomain(slug);
  const doneInDomain = domainTopics.reduce(
    (count, topic) => count + (completed.has(topicKey(topic.domainSlug, topic.slug)) ? 1 : 0),
    0
  );

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />

      <main className="px-4 pb-12 pt-6 sm:px-6 lg:pl-64">
        <div className="mx-auto max-w-7xl">
          {/* Header */}
          <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
                Learn
              </p>
              <h1 className="mb-2 text-3xl font-bold">Learning Hub</h1>
              <p className="max-w-2xl text-gray-400">
                Structured, interview-ready lessons across {LEARNING_DOMAINS.length} VLSI domains.
                Pick a domain, read a lesson, then practice with questions and mock interviews.
              </p>
              <p className="mt-2 text-xs text-gray-500" data-testid="learning-stats">
                {ALL_TOPICS.length} lessons · {completedTotal} completed
                {sessionStatus !== 'loading' && !isSignedIn ? ' · Sign in to sync progress' : ''}
              </p>
            </div>
            <div className="relative w-full md:w-96">
              <label htmlFor="learning-search" className="sr-only">
                Search learning topics
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500"
              />
              <input
                id="learning-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topics, concepts, and lessons..."
                className="w-full rounded-xl border border-white/10 bg-navy-800 py-2.5 pl-9 pr-10 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Desktop domain sidebar (single domain selector on large screens) */}
            <aside className="hidden lg:col-span-3 lg:sticky lg:top-24 lg:block">
              <GlassCard className="p-4">
                <h2 className="mb-3 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
                  <GraduationCap className="h-4 w-4 text-blue-400" aria-hidden="true" />
                  Domains
                </h2>
                <nav
                  aria-label="Learning domains"
                  className="max-h-[calc(100vh-13rem)] space-y-1 overflow-y-auto pr-1"
                >
                  {LEARNING_DOMAINS.map((d) => {
                    const topics = domainTopicsFor(d.slug);
                    const done = topics.reduce(
                      (count, t) => count + (completed.has(topicKey(t.domainSlug, t.slug)) ? 1 : 0),
                      0
                    );
                    const pct = topics.length ? Math.round((done / topics.length) * 100) : 0;
                    const active = d.slug === domain.slug;
                    return (
                      <button
                        key={d.slug}
                        type="button"
                        onClick={() => selectDomain(d.slug)}
                        aria-current={active ? 'true' : undefined}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                          active
                            ? 'border-blue-500/60 bg-blue-500/15 text-white'
                            : 'border-transparent text-gray-400 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span aria-hidden="true" className="text-base">
                            {d.icon}
                          </span>
                          <span className="flex-1 truncate text-sm font-medium">{d.name}</span>
                          <span className="text-[11px] tabular-nums text-gray-400">
                            {done}/{topics.length}
                          </span>
                        </span>
                        <span
                          className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10"
                          aria-hidden="true"
                        >
                          <span
                            className="block h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: d.color }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </GlassCard>
            </aside>

            {/* Main content */}
            <section className="lg:col-span-9" aria-label="Lessons">
              {/* Mobile domain selector */}
              <div className="mb-4 lg:hidden">
                <label
                  htmlFor="domain-select"
                  className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-400"
                >
                  Domain
                </label>
                <select
                  id="domain-select"
                  value={domain.slug}
                  onChange={(e) => selectDomain(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-navy-800 px-4 py-3 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
                >
                  {LEARNING_DOMAINS.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name} ({domainTopicsFor(d.slug).length} topics)
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
                      {isSearching ? (
                        <>Search results for &quot;{trimmedQuery}&quot;</>
                      ) : (
                        <>
                          <span aria-hidden="true">{domain.icon}</span>
                          {domain.name}
                        </>
                      )}
                    </h2>
                    <p className="mt-1 text-sm text-gray-400">
                      {isSearching
                        ? `Matching lessons across all ${LEARNING_DOMAINS.length} domains`
                        : domain.description}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-gray-300">
                      {results.length} topics
                    </span>
                    {!isSearching && (
                      <div className="mt-1 text-[11px] text-gray-500">
                        {doneInDomain} of {domainTopics.length} completed
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2"
                  role="group"
                  aria-label="Filter by difficulty"
                >
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={difficulty === option.value}
                      onClick={() => setDifficulty(option.value)}
                      className={`rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        difficulty === option.value
                          ? 'border-blue-500 bg-blue-500/20 text-blue-300'
                          : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {results.length === 0 ? (
                <GlassCard className="p-10 text-center text-gray-400">
                  {isSearching ? (
                    <>
                      <p>
                        No topics match &quot;{trimmedQuery}&quot;. Try a different search term
                        {difficulty !== 'all' ? ' or difficulty level' : ''}.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('');
                          setDifficulty('all');
                        }}
                        className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                      >
                        Clear search
                      </button>
                    </>
                  ) : (
                    <>
                      <p>
                        No {difficulty} topics in {domain.name} yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setDifficulty('all')}
                        className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                      >
                        Show all levels
                      </button>
                    </>
                  )}
                </GlassCard>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {results.map((topic) => {
                    const key = topicKey(topic.domainSlug, topic.slug);
                    const isDone = completed.has(key);
                    const isOpen = !!activeTopic && activeKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => openTopic(topic)}
                        aria-haspopup="dialog"
                        data-testid={`topic-card-${topic.domainSlug}-${topic.slug}`}
                        className={`group flex h-full flex-col rounded-xl border p-5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                          isOpen
                            ? 'border-blue-500 bg-blue-500/15'
                            : 'border-white/10 bg-white/[0.03] hover:border-blue-500/40 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="mb-2 flex items-start justify-between gap-3">
                          {isSearching ? (
                            <span className="flex min-w-0 items-center gap-1.5 text-xs text-gray-400">
                              <span aria-hidden="true">{topic.domainIcon}</span>
                              <span className="truncate">{topic.domainName}</span>
                            </span>
                          ) : (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${DIFFICULTY_BADGE[topic.difficulty]}`}
                            >
                              {topic.difficulty}
                            </span>
                          )}
                          {isDone ? (
                            <CheckCircle
                              className="h-5 w-5 shrink-0 text-green-400"
                              aria-label="Completed"
                            />
                          ) : (
                            <Circle
                              className="h-4 w-4 shrink-0 text-gray-600 transition-colors group-hover:text-blue-400"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="mb-1.5 block text-base font-semibold leading-snug text-white">
                          {topic.name}
                        </span>
                        <span
                          className="mb-4 block flex-1 text-sm leading-relaxed text-gray-400"
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {topic.summary}
                        </span>
                        <span className="mt-auto flex items-center justify-between gap-2 text-xs text-gray-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {topic.estimatedMinutes} min
                          </span>
                          {isSearching ? (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${DIFFICULTY_BADGE[topic.difficulty]}`}
                            >
                              {topic.difficulty}
                            </span>
                          ) : isDone ? (
                            <span className="font-medium text-green-400">Completed</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-blue-400 transition-transform group-hover:translate-x-0.5">
                              Start
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {activeTopic && (
        <LessonDrawer
          topic={activeTopic}
          completed={completed.has(topicKey(activeTopic.domainSlug, activeTopic.slug))}
          saving={savingProgress}
          error={progressError}
          signedIn={isSignedIn}
          prevTopic={prevTopic}
          nextTopic={nextTopic}
          onClose={closeLesson}
          onToggleComplete={toggleComplete}
          onNavigate={openTopic}
        />
      )}
    </div>
  );
}
