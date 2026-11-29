/**
 * Home list: contacts and groups in one list, most recent conversation first.
 * Pure so it can be tested; the screen loads the data.
 */
import { displayBody } from '../location/position';

export interface InboxRow {
  kind: 'contact' | 'group';
  id: string;
  name: string;
  /** "Toi : …" for our own messages, sender name in groups. */
  preview: string | null;
  lastAt: number | null;
  /** Our messages not delivered yet (contacts only). */
  pending: number;
}

export interface Last {
  body: string;
  createdAt: number;
  /** 'me', or the sender's name for group messages from others. */
  from: 'me' | string | null;
}

export function previewOf(last: Last | undefined): string | null {
  if (!last) return null;
  const body = displayBody(last.body).replace(/\s+/g, ' ').trim();
  if (last.from === 'me') return `Toi : ${body}`;
  return last.from ? `${last.from} : ${body}` : body;
}

export function buildInbox(input: {
  contacts: { id: string; name: string }[];
  groups: { id: string; name: string }[];
  lastByContact: Record<string, Last | undefined>;
  lastByGroup: Record<string, Last | undefined>;
  pending: Record<string, number>;
}): InboxRow[] {
  const rows: InboxRow[] = [
    ...input.contacts.map(c => {
      const last = input.lastByContact[c.id];
      return {
        kind: 'contact' as const,
        id: c.id,
        name: c.name,
        preview: previewOf(last),
        lastAt: last?.createdAt ?? null,
        pending: input.pending[c.id] ?? 0,
      };
    }),
    ...input.groups.map(g => {
      const last = input.lastByGroup[g.id];
      return {
        kind: 'group' as const,
        id: g.id,
        name: g.name,
        preview: previewOf(last),
        lastAt: last?.createdAt ?? null,
        pending: 0,
      };
    }),
  ];
  // Recent conversations first; never-used ones after, by name.
  return rows.sort((a, b) => {
    if (a.lastAt !== null && b.lastAt !== null) return b.lastAt - a.lastAt;
    if (a.lastAt !== null) return -1;
    if (b.lastAt !== null) return 1;
    return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
  });
}
