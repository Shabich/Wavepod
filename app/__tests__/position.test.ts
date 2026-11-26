import {
  POSITION_MARKER,
  displayBody,
  distanceLabel,
  distanceMeters,
  encodePosition,
  formatPosition,
  parsePosition,
} from '../src/location/position';
import { MAX_GROUP_TEXT } from '../src/groups/codec';

describe('shared position', () => {
  it('round-trips at 1 m precision and stays tiny', () => {
    const body = encodePosition({
      latitude: 45.923104,
      longitude: 6.869731,
      accuracy: 12.4,
    });
    expect(body).toBe(`${POSITION_MARKER}geo:45.92310,6.86973;u=12`);
    expect(new TextEncoder().encode(body).length).toBeLessThan(30);
    expect(new TextEncoder().encode(body).length).toBeLessThan(MAX_GROUP_TEXT);
    expect(parsePosition(body)).toEqual({
      latitude: 45.9231,
      longitude: 6.86973,
      accuracy: 12,
    });
  });

  it('handles the southern and western hemispheres and missing accuracy', () => {
    const body = encodePosition({ latitude: -33.86882, longitude: -70.0 });
    expect(parsePosition(body)).toEqual({
      latitude: -33.86882,
      longitude: -70,
    });
    expect(formatPosition({ latitude: -33.86882, longitude: -70 })).toBe(
      '33.86882° S, 70.00000° O',
    );
  });

  it('ignores normal text, even when it looks like a geo URI', () => {
    expect(parsePosition('geo:45.1,6.1')).toBeNull();
    expect(parsePosition('Salut')).toBeNull();
    expect(parsePosition(`${POSITION_MARKER}geo:95,6`)).toBeNull();
    expect(parsePosition(`${POSITION_MARKER}pas une position`)).toBeNull();
    expect(displayBody('Salut')).toBe('Salut');
    expect(displayBody(encodePosition({ latitude: 1, longitude: 2 }))).toBe(
      '📍 Position partagée',
    );
  });

  it('rejects impossible coordinates', () => {
    expect(() => encodePosition({ latitude: 91, longitude: 0 })).toThrow();
    expect(() => encodePosition({ latitude: NaN, longitude: 0 })).toThrow();
  });

  it('measures distances', () => {
    // Chamonix → Aiguille du Midi summit: about 6 km horizontally.
    const d = distanceMeters(
      { latitude: 45.9237, longitude: 6.8694 },
      { latitude: 45.8785, longitude: 6.8874 },
    );
    expect(d).toBeGreaterThan(5000);
    expect(d).toBeLessThan(5500);
    expect(distanceLabel(234)).toBe('230 m');
    expect(distanceLabel(5234)).toBe('5.2 km');
    expect(distanceLabel(15234)).toBe('15 km');
  });
});
