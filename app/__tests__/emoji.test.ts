import { Utf8TextDecoder } from '../src/polyfills/textDecoder';
import {
  MAX_PLAINTEXT_LENGTH,
  decodeText,
  encodeText,
} from '../src/protocol/codec';
import { truncateUtf8 } from '../src/groups/codec';
import { ellipsize } from '../src/ui/format';

const SAMPLES = [
  'On se retrouve au refuge 🏔️👍',
  'Famille 👨‍👩‍👧‍👦 au complet',
  'Drapeau 🇫🇷, peau 👋🏽, cœur ❤️',
];

describe('emoji', () => {
  it('round-trip through the message codec and the Hermes decoder', () => {
    const dec = new Utf8TextDecoder('utf-8', { fatal: true });
    for (const t of SAMPLES) {
      const bytes = encodeText(t);
      expect(decodeText(bytes)).toBe(t);
      expect(dec.decode(bytes)).toBe(t);
    }
  });

  it('cost several bytes each against the radio limit', () => {
    expect(new TextEncoder().encode('👍').length).toBe(4);
    expect(new TextEncoder().encode('👨‍👩‍👧‍👦').length).toBe(25);
    // A message of only simple emoji: 42 of them fit.
    expect(Math.floor(MAX_PLAINTEXT_LENGTH / 4)).toBe(42);
  });

  it('are never split into broken characters when shortened', () => {
    const t = '👍'.repeat(10);
    const short = ellipsize(t, 5);
    expect(short).toBe('👍👍👍👍…');
    expect(/[\ud800-\udbff](?![\udc00-\udfff])/.test(short)).toBe(false);
    expect(ellipsize('ab👨‍👩', 4)).toBe('ab👨…');
    expect(truncateUtf8('a👍', 3)).toBe('a');
  });
});
