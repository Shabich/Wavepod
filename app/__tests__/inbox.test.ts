import { buildInbox, previewOf } from '../src/ui/inbox';
import { shortDateLabel } from '../src/ui/format';
import { encodePosition } from '../src/location/position';

describe('home list', () => {
  it('mixes contacts and groups, most recent first, then by name', () => {
    const rows = buildInbox({
      contacts: [
        { id: 'c1', name: 'Zoé' },
        { id: 'c2', name: 'bruno' },
        { id: 'c3', name: 'Alice' },
      ],
      groups: [{ id: 'g1', name: 'Cordée' }],
      lastByContact: {
        c1: { body: 'Salut', createdAt: 100, from: null },
        c2: undefined,
      },
      lastByGroup: { g1: { body: 'On part', createdAt: 200, from: 'Alice' } },
      pending: { c1: 2 },
    });
    expect(rows.map(r => r.name)).toEqual(['Cordée', 'Zoé', 'Alice', 'bruno']);
    expect(rows[0]).toMatchObject({
      kind: 'group',
      preview: 'Alice : On part',
    });
    expect(rows[1].pending).toBe(2);
    expect(rows[2].preview).toBeNull();
  });

  it('previews positions and own messages readably', () => {
    expect(
      previewOf({
        body: encodePosition({ latitude: 45, longitude: 6 }),
        createdAt: 1,
        from: 'me',
      }),
    ).toBe('Toi : 📍 Position partagée');
    expect(previewOf({ body: 'a\n\nb', createdAt: 1, from: null })).toBe('a b');
  });

  it('labels dates like a messaging app', () => {
    const now = new Date(2026, 10, 27, 15, 0).getTime(); // Friday
    expect(shortDateLabel(new Date(2026, 10, 27, 9, 5).getTime(), now)).toBe(
      '09:05',
    );
    expect(shortDateLabel(new Date(2026, 10, 26, 22, 0).getTime(), now)).toBe(
      'hier',
    );
    expect(shortDateLabel(new Date(2026, 10, 23, 8, 0).getTime(), now)).toBe(
      'lun.',
    );
    expect(shortDateLabel(new Date(2026, 9, 3, 8, 0).getTime(), now)).toBe(
      '03/10',
    );
  });
});
