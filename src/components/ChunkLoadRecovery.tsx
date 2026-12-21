'use client';

import { useEffect } from 'react';
import {
  isChunkLoadError,
  isNextChunkUrl,
  reloadOnceForStaleChunks,
} from '@/lib/chunk-recovery';

/**
 * Watches for failed Next.js chunk loads (typically caused by a tab that was
 * open across a deployment) and reloads the page once so the fresh HTML/JS is
 * fetched. Renders nothing.
 */
export function ChunkLoadRecovery() {
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const message = event?.message || '';
      if (isChunkLoadError(message)) {
        reloadOnceForStaleChunks(message);
        return;
      }

      // Script element load failures don't bubble; we listen in the capture
      // phase so a 404'd chunk shows up on event.target instead.
      const target = event?.target as HTMLElement | null;
      const src = target && 'src' in target ? String((target as HTMLScriptElement).src || '') : '';
      if (isNextChunkUrl(src)) {
        reloadOnceForStaleChunks(src);
      }
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason: any = event?.reason;
      const message =
        typeof reason === 'string' ? reason : reason?.message || reason?.name || '';
      if (isChunkLoadError(String(message))) {
        reloadOnceForStaleChunks(String(message));
      }
    };

    window.addEventListener('error', handleError, true);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError, true);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  return null;
}
