/**
 * Maps any internal or network error into a clean, user-friendly English message.
 * Never exposes backend provider names (Firebase, Cloudflare, R2, Firestore, etc.).
 */
export function toSafeErrorMessage(err: unknown, fallback = 'Connection error. Please try again.'): string {
  if (!err) return fallback;
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  // Pass through intentional app validation messages that don't mention backend names
  const forbidden = [
    'firebase',
    'firestore',
    'cloudflare',
    'r2',
    'resend',
    'wrangler',
    'auth/',
    'permission-denied',
    'setdoc',
    'updatedoc',
    'getdoc',
    'deletedoc',
    'unsupported field value',
    'found in document',
  ];
  const containsInternal = forbidden.some((word) => lower.includes(word));

  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return 'Sign-in was cancelled. Please try again.';
  }
  if (lower.includes('network-request-failed') || lower.includes('failed to fetch')) {
    return 'Connection error. Please check your internet connection and try again.';
  }
  if (lower.includes('wrong-password') || lower.includes('invalid-credential')) {
    return 'Invalid email or password. Please check and try again.';
  }
  if (lower.includes('user-not-found')) {
    return 'No account found with this email address.';
  }
  if (lower.includes('email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (lower.includes('weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (lower.includes('requires-recent-login')) {
    return 'For security, please sign out and sign in again before changing your password.';
  }
  if (lower.includes('unauthorized-domain') || lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Connection error. Unable to verify access right now. Please try again.';
  }

  if (!containsInternal && raw.trim().length > 0 && raw.trim().length < 180) {
    return raw;
  }

  return fallback;
}
