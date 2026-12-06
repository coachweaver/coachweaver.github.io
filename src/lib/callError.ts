// A readable message from a failed function call. Our functions send their own sentences.
// Anything else (no connection, a crash) gets the fallback instead of a code like "internal".
export function callError(e: unknown, fallback: string): string {
  const err = e as { code?: string; message?: string }
  const message = (err?.message ?? '').replace(/\s*\[\d+\]$/, '') // Firebase adds the HTTP status, like " [503]"
  const generic = !message || err.code === 'functions/internal' || /^[a-z-]+$/.test(message)
  return generic ? fallback : message
}
