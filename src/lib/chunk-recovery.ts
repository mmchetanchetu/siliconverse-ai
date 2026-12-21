const RELOAD_KEY = 'sv-stale-chunk-reload-at';
const COOLDOWN_MS = 30_000;

export const CHUNK_ERROR_PATTERN =
  /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Failed to load script/i;

export function isChunkLoadError(message: string | null | undefined): boolean {
  return !!message && CHUNK_ERROR_PATTERN.test(message);
}

/**
 * Reload the page once to recover from stale JS chunks.
 *
 * A tab opened before a new deployment keeps references to chunk hashes that
 * the new deployment no longer serves. When one of those chunks 404s, React
 * never hydrates and the page appears completely unresponsive until reloaded.
 * We reload automatically, but only if we have not already done so in the last
 * 30 seconds (prevents reload loops if an asset is genuinely missing).
 */
export function reloadOnceForStaleChunks(reason: string): boolean {
  if (typeof window === 'undefined') return false;

  let canReload = false;
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
    if (!Number.isFinite(last) || last <= 0 || Date.now() - last >= COOLDOWN_MS) {
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      canReload = true;
    }
  } catch {
    // Storage unavailable (e.g. hardened privacy mode): do not risk a reload loop.
    return false;
  }

  if (!canReload) return false;

  console.warn('[chunk-recovery] Reloading page to recover from stale assets:', reason);
  window.location.reload();
  return true;
}

/** True when a resource URL looks like a Next.js JS chunk (not CSS/font/image). */
export function isNextChunkUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /\/_next\/static\/(chunks|app)\/[^?#]+\.js(\?|$)/.test(url);
}

/**
 * Inline script injected into <head>. It must be plain ES5 with no
 * dependencies so it runs before Next.js's async chunk scripts: if one of
 * those chunks fails to load (404 from an outdated deployment), the page
 * would otherwise never hydrate. Capturing the error on window lets us reload
 * once, guarded by a 30s sessionStorage cooldown to avoid reload loops.
 */
export const CHUNK_RECOVERY_SCRIPT =
  "(function(){try{var K='sv-stale-chunk-reload-at';window.addEventListener('error',function(e){try{var t=e&&e.target;if(!t||t.tagName!=='SCRIPT'||!t.src)return;var s=String(t.src);if(!/\\/_next\\/static\\/(chunks|app)\\/[^?#]+\\.js(\\?|$)/.test(s))return;var last=Number(sessionStorage.getItem(K)||0);if(last&&Date.now()-last<30000)return;sessionStorage.setItem(K,String(Date.now()));window.location.reload();}catch(_){}},true);}catch(_){}})();";
