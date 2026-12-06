// Shared by the page and the service worker (no DOM).

export const CACHE_PREFIX = 'pidief-';
/** Caches kept across app versions (the SW deletes other pidief-* caches when it activates). */
export const KEPT_CACHES: string[] = [];
