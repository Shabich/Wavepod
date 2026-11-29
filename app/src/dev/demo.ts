/**
 * Development only: fills a sample conversation (README screenshots, UI work).
 * Opened with `xcrun simctl openurl booted wavepod://demo` on a Debug build.
 * Creates a fake contact "Camille"; never reachable in release builds.
 */
import type { AppServices } from '../app/services';
import { sha256 } from '@noble/hashes/sha2.js';
import { encodePosition } from '../location/position';

export const DEMO_URL = 'wavepod://demo';
/** Opens the map on the demo meeting point. */
export const DEMO_MAP_URL = 'wavepod://demo/map';
export const DEMO_POINT = {
  latitude: 48.85296,
  longitude: 2.34992,
  accuracy: 6,
};

export async function seedDemo(s: AppServices): Promise<string | null> {
  const repo = s.engine.contacts;
  const now = Date.now();
  // Fixed fake key: re-running updates the same demo contact.
  const contact = await repo.upsert({
    publicKey: sha256(new TextEncoder().encode('wavepod/demo/camille')),
    name: 'Camille',
  });
  // Never transmit anything to this fake contact.
  await repo.markHelloSent(contact.id, now);
  await repo.markProfileSent(contact.id, Number.MAX_SAFE_INTEGER);
  await repo.applyProfile(contact.id, {
    name: 'Camille',
    bio: 'Guide en Vanoise',
    avatar: { icon: 4, color: 1 }, // mountain-snow, teal
  });
  await repo.markSeen(contact.id, 0, now - 4 * 60_000);
  const min = 60_000;
  const lines: [
    'in' | 'out',
    string,
    number,
    'received' | 'read' | 'delivered' | 'moduleAck',
  ][] = [
    ['in', 'Salut ! Tu montes au refuge ce week-end ?', 42, 'received'],
    ['out', 'Oui, départ samedi 8 h 🥾', 40, 'read'],
    ['in', 'Top. Je t’envoie le point de rendez-vous', 31, 'received'],
    ['in', encodePosition(DEMO_POINT), 30, 'received'],
    ['out', 'Vu, j’y serai 👍', 28, 'read'],
    ['in', 'Ici, pas de réseau, mais ça passe par la radio 📡', 6, 'received'],
    ['out', 'Parfait, à samedi !', 2, 'moduleAck'],
  ];
  // Demo ids are 900001+: drop copies left on other contacts by older demo runs.
  await s.db.execute(
    'DELETE FROM messages WHERE message_id BETWEEN 900001 AND 900099 AND contact_id <> ?',
    [contact.id],
  );
  let id = 900_001;
  for (const [direction, body, ago, status] of lines) {
    await s.engine.messages.insert({
      contactId: contact.id,
      direction,
      messageId: id++,
      body,
      status,
      createdAt: now - ago * min,
    });
  }
  return contact.id;
}
