'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Briefcase,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Mic,
  X,
} from 'lucide-react';
import type { FlatTopic } from '@/lib/learning-content';
import { LessonMarkdown } from './LessonMarkdown';

export const DIFFICULTY_BADGE: Record<string, string> = {
  beginner: 'bg-green-500/15 text-green-400 border-green-500/30',
  intermediate: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
  advanced: 'bg-red-500/15 text-red-300 border-red-500/30',
};

interface LessonDrawerProps {
  topic: FlatTopic;
  completed: boolean;
  saving: boolean;
  error: string;
  signedIn: boolean;
  prevTopic?: FlatTopic;
  nextTopic?: FlatTopic;
  onClose: () => void;
  onToggleComplete: (topic: FlatTopic) => void;
  onNavigate: (topic: FlatTopic) => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function LessonDrawer({
  topic,
  completed,
  saving,
  error,
  signedIn,
  prevTopic,
  nextTopic,
  onClose,
  onToggleComplete,
  onNavigate,
}: LessonDrawerProps & { academic?: TopicAcademicMeta }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const topicId = `${topic.domainSlug}:${topic.slug}`;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [topicId]);

  // Render prerequisite chips (shown under topic name; disabled until completed if we add prereq-aware progress later).
  const prerequisiteChips = topic.academic?.prerequisites?.map(p => (
    <span
      key={p}
      className="rounded-full border px-2 py-0.5 text-[10px] font-medium text-gray-400 mr-1"
    >
      {p}
    </span>
  )) ?? [];

  // Review status badge (shown next to difficulty).
  const reviewStatusBadge = topic.academic?.reviewStatus ? (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
        topic.academic.reviewStatus === 'reviewed'
          ? 'text-green-400 border-green-500/30 bg-green-500/10'
          : topic.academic.reviewStatus === 'in-review'
            ? 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'
            : 'text-red-400 border-red-500/30 bg-red-500/10'
      }`}
    >
      {topic.academic.reviewStatus}
    </span>
  ) : null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
        data-testid="lesson-overlay"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lesson-title"
        data-testid="lesson-drawer"
        className="relative z-10 flex h-full w-full max-w-3xl flex-col border-l border-white/10 bg-navy-900 shadow-2xl"
      >
        {/* Header */}
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-5 pb-5 pt-6 sm:px-8">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-gray-400">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true">{topic.domainIcon}</span>
                {topic.domainName}
              </span>
              <span aria-hidden="true">•</span>
              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${DIFFICULTY_BADGE[topic.difficulty]}`}>
                {topic.difficulty}
              </span>
              {reviewStatusBadge}
              <span aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {topic.estimatedMinutes} min
              </span>
              {completed && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1 text-green-400">
                    <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Completed
                  </span>
                </>
              )}
            </div>
            <h2 id="lesson-title" className="text-2xl font-bold leading-tight text-white">
              {topic.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-400">{topic.summary}</p>
            {/* Prerequisite chips shown under topic name */}
            {prerequisiteChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {prerequisiteChips}
              </div>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close lesson"
            className="shrink-0 rounded-lg border border-white/10 p-2 text-gray-400 transition-colors hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <section aria-label="Key concepts" className="mb-6">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
              Key Concepts
            </h3>
            <div className="flex flex-wrap gap-2">
              {topic.keyConcepts.map((concept) => (
                <span
                  key={concept}
                  className="rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-300"
                >
                  {concept}
                </span>
              ))}
            </div>
          </section>

          <div className="border-t border-white/10 pt-2">
            <LessonMarkdown markdown={topic.body} academic={topic.academic} />
          </div>

          {/* Practice links */}
          <section aria-label="Practice this topic" className="mt-8 border-t border-white/10 pt-6">
            <h3 className="mb-3 text-sm font-semibold text-white">Practice this topic</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Link
                href={`/question-bank?q=${encodeURIComponent(topic.name)}`}
                className="group rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-blue-500/40 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <span className="mb-1 flex items-center gap-2 text-sm font-medium text-white">
                  <BookOpen className="h-4 w-4 text-blue-400" aria-hidden="true" />
                  Question Bank
                </span>
                <span className="block text-xs text-gray-400">Find related interview questions</span>
              </Link>
              <Link
                href="/interviews"
                className="group rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-blue-500/40 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <span className="mb-1 flex items-center gap-2 text-sm font-medium text-white">
                  <Mic className="h-4 w-4 text-green-400" aria-hidden="true" />
                  Mock Interview
                </span>
                <span className="block text-xs text-gray-400">Practice a timed interview</span>
              </Link>
              <Link
                href="/roadmaps"
                className="group rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-blue-500/40 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <span className="mb-1 flex items-center gap-2 text-sm font-medium text-white">
                  <Briefcase className="h-4 w-4 text-purple-400" aria-hidden="true" />
                  Roadmaps
                </span>
                <span className="block text-xs text-gray-400">Follow a structured learning path</span>
              </Link>
            </div>
          </section>

          {/* Prev / Next within the same domain */}
          {(prevTopic || nextTopic) && (
            <nav aria-label="Lesson navigation" className="mt-6 flex items-stretch justify-between gap-3">
              {prevTopic ? (
                <button
                  type="button"
                  onClick={() => onNavigate(prevTopic)}
                  aria-label={`Previous topic: ${prevTopic.name}`}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition-colors hover:border-blue-500/40 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <ChevronLeft className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-[11px] uppercase tracking-wider text-gray-500">Previous</span>
                    <span className="block truncate text-sm font-medium text-gray-200">{prevTopic.name}</span>
                  </span>
                </button>
              ) : (
                <span className="flex-1" />
              )}
              {nextTopic ? (
                <button
                  type="button"
                  onClick={() => onNavigate(nextTopic)}
                  aria-label={`Next topic: ${nextTopic.name}`}
                  className="flex min-w-0 flex-1 items-center justify-end gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-right transition-colors hover:border-blue-500/40 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <span className="min-w-0">
                    <span className="block text-[11px] uppercase tracking-wider text-gray-500">Next</span>
                    <span className="block truncate text-sm font-medium text-gray-200">{nextTopic.name}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                </button>
              ) : (
                <span className="flex-1" />
              )}
            </nav>
          )}
        </div>

        {/* Footer */}
        <footer className="shrink-0 border-t border-white/10 bg-navy-900 px-5 py-4 sm:px-8">
          {error && (
            <p role="alert" className="mb-2 text-xs text-red-400">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onToggleComplete(topic)}
              disabled={saving}
              aria-pressed={completed}
              title={completed ? 'Mark as not complete' : 'Mark this lesson as complete'}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-60 ${
                completed
                  ? 'border border-green-500/50 bg-green-500/20 text-green-300 hover:bg-green-500/25'
                  : 'bg-gradient-to-r from-blue-500 to-green-400 text-navy-900 hover:opacity-95'
              }`}
            >
              {completed ? (
                <CheckCircle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? 'Saving...' : completed ? 'Completed' : 'Mark as complete'}
            </button>
            <p className="text-[11px] text-gray-500">
              {signedIn ? 'Progress is saved to your account.' : 'Sign in to sync progress across devices.'}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
