/** "vu il y a 4 min": last radio signal, never "online". */
export function lastSeenLabel(
  lastSeenAt: number | null,
  now = Date.now(),
): string {
  if (lastSeenAt === null) return 'jamais entendu';
  const s = Math.max(0, Math.round((now - lastSeenAt) / 1000));
  if (s < 60) return "vu à l'instant";
  const m = Math.round(s / 60);
  if (m < 60) return `vu il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `vu il y a ${h} h`;
  return `vu il y a ${Math.round(h / 24)} j`;
}

export function timeLabel(t: number): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`;
}

/** "4 min", "2 h", "3 j": how long something has lasted. */
export function durationLabel(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} j`;
}

/**
 * Space left in a message. Limits are in UTF-8 bytes (radio payload): a letter
 * counts 1 (2 when accented), an emoji 4 or more.
 */
export function remainingLabel(bytesLeft: number): string {
  return `${bytesLeft} restants · un émoji compte pour 4`;
}

/** Shortens text without splitting an emoji (cuts on code points). */
export function ellipsize(text: string, maxChars: number): string {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  // Drop a dangling joiner or variation selector left by the cut.
  const kept = chars.slice(0, maxChars - 1);
  while (kept.length && /[‍️]/.test(kept[kept.length - 1])) {
    kept.pop();
  }
  return `${kept.join('')}…`;
}

/** Conversation list date: "14:05" today, "hier", weekday this week, else "12/03". */
export function shortDateLabel(t: number, now = Date.now()): string {
  const d = new Date(t);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const day = 86_400_000;
  if (t >= today.getTime()) return timeLabel(t);
  if (t >= today.getTime() - day) return 'hier';
  if (t >= today.getTime() - 6 * day) {
    return ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][d.getDay()];
  }
  return `${String(d.getDate()).padStart(2, '0')}/${String(
    d.getMonth() + 1,
  ).padStart(2, '0')}`;
}
