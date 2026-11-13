// Client-safe helpers for WordPress image URLs.

/** WordPress names its resized copies "<name>-300x169.webp" (or "-36x36",
 *  "-21x36"…); the original upload is "<name>.webp". This guesses the
 *  original from a resized copy's address — callers keep the resized URL as a
 *  fallback for when the guess 404s (an offloaded original, a renamed file). */
export function fullSizeUrl(url: string): string {
  return url.replace(/-\d+x\d+(\.[a-z0-9]+)(\?.*)?$/i, "$1$2");
}
