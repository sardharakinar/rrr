export function safeReturnPath(fallback: string): string {
  if (typeof window === 'undefined') {
    return fallback;
  }
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return fallback;
  }
  return next;
}

export function loginUrl(loginPath: string, returnTo: string): string {
  return `${loginPath}?next=${encodeURIComponent(returnTo)}`;
}
