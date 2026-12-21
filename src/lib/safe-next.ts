/** Stand-in origin for resolving `next`: anything that leaves it isn't a path on this site. */
const HERE = 'https://norabox.invalid';

/**
 * Where to go after logging in (`?next=`), as a path on this site, or '/' for anything else, so a
 * login link can't send people to another site. Browsers read `/\evil.com` as `//evil.com` and drop
 * tabs and newlines inside URLs, so a leading `/` alone proves nothing: backslashes and control
 * characters are refused, and what's left must still resolve to this site, before and after tidying.
 */
export function safeNextPath(next: string | null | undefined): string {
    if (!next || next.length > 2048 || !next.startsWith('/') || next.startsWith('//')) return '/';
    if (/[\\\u0000-\u001f\u007f]/.test(next)) return '/';
    try {
        const url = new URL(next, HERE);
        if (url.origin !== HERE) return '/';
        const path = `${url.pathname}${url.search}${url.hash}`;
        // Resolving can make one: `/a/../..//evil.com` becomes `//evil.com`.
        return path.startsWith('//') ? '/' : path;
    } catch {
        return '/';
    }
}
