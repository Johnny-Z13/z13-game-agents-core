// Inclusive opening, exclusive closing. Time is in milliseconds.
export function target(round) {
  return { x: 100 + (round * 137) % 440, y: 135 + (round * 73) % 120 };
}

export function score(windowMs, elapsedMs, aim) {
  return aim && elapsedMs >= 0 && elapsedMs < windowMs ? 'hit' : 'miss';
}
