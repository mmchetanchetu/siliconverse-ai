'use client';

import { useEffect } from 'react';
import {
  isChunkLoadError,
  reloadOnceForStaleChunks,
} from '@/lib/chunk-recovery';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // A chunk-load failure usually means the tab is running an outdated build
    // after a deployment. Reload once to pick up the new assets.
    if (isChunkLoadError(error?.message) || isChunkLoadError(error?.name)) {
      reloadOnceForStaleChunks(error?.message || error?.name || 'route error');
    }
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-navy-900 px-6 text-center text-white">
      <h1 className="mb-2 text-2xl font-bold">Something went wrong</h1>
      <p className="mb-6 max-w-md text-sm text-gray-400">
        This usually happens right after an update. Reloading the page should fix it.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-gradient-to-r from-blue-500 to-green-400 px-5 py-2.5 text-sm font-semibold text-navy-900 transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          Reload page
        </button>
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium text-gray-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
