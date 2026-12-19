import { describe, expect, it } from 'vitest';
import { bodies, bodyNamed, rev } from './astro';
import { eventsBetween, type SkyEvent, type SkyEventKind, upcomingEvents } from './calendar';
import { GATE_SPAN, GATE_START, NAKSHATRA_SPAN, siderealLongitude } from './traditions';

const DAY_MS = 86_400_000;
const tonight = new Date(Date.UTC(2026, 11, 17, 12, 40));
const STARTING_POINTS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 1 + 2 * i, 2 * i, 5 * i)));

const sky = (date: Date): { sun: number; moon: number } => {
  const list = bodies(date);
  return { sun: bodyNamed(list, 'Sun').lon, moon: bodyNamed(list, 'Moon').lon };
};

const distanceToMultiple = (angle: number, span: number): number => {
  const r = rev(angle) % span;
  return Math.min(r, span - r);
};

function eventOf(events: readonly SkyEvent[], kind: SkyEventKind): SkyEvent {
  const event = events.find((e) => e.kind === kind);
  if (!event) throw new Error(`No ${kind} event in ${JSON.stringify(events)}`);
  return event;
}

const eventsOfKind = (kind: SkyEventKind): SkyEvent[] =>
  STARTING_POINTS.map((from) => eventOf(upcomingEvents(from), kind));

describe('upcoming sky events', () => {
  it('lists only events after the starting instant, sorted by time', () => {
    const times = upcomingEvents(tonight).map((e) => e.at.getTime());
    expect(times.every((t) => t > tonight.getTime())).toBe(true);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('finds one event of each kind within the default 40 days of 17 December 2026', () => {
    expect(
      upcomingEvents(tonight)
        .map((e) => e.kind)
        .sort(),
    ).toEqual(['full-moon', 'meteor-peak', 'moon-mansion', 'new-moon', 'solar-term', 'sun-gate']);
  });

  it('lists nothing beyond the horizon', () => {
    const horizonMs = tonight.getTime() + 3 * DAY_MS;
    const events = upcomingEvents(tonight, 3);
    expect(events.every((e) => e.at.getTime() <= horizonMs)).toBe(true);
    expect(events.map((e) => e.kind)).not.toContain('solar-term');
  });

  it('keeps every event within 40 days by default', () => {
    const horizonMs = tonight.getTime() + 40 * DAY_MS;
    expect(upcomingEvents(tonight).every((e) => e.at.getTime() <= horizonMs)).toBe(true);
  });

  it('rejects an invalid date or a negative horizon', () => {
    expect(() => upcomingEvents(new Date(Number.NaN))).toThrow(/date/);
    expect(() => upcomingEvents(tonight, -1)).toThrow(/horizon/i);
  });
});

describe('the Moon entering a mansion', () => {
  it('moves from Uttara Bhadrapada into Revati after 17 December 2026', () => {
    expect(eventOf(upcomingEvents(tonight), 'moon-mansion').name).toBe('Revati');
  });

  it('wraps from Revati into Ashwini', () => {
    const revati = eventOf(upcomingEvents(tonight), 'moon-mansion');
    expect(eventOf(upcomingEvents(revati.at), 'moon-mansion').name).toBe('Ashwini');
  });

  it('lands within 0.02° of a mansion boundary', () => {
    const misses = eventsOfKind('moon-mansion').map((e) =>
      distanceToMultiple(siderealLongitude(sky(e.at).moon, e.at), NAKSHATRA_SPAN),
    );
    expect(Math.max(...misses)).toBeLessThan(0.02);
  });
});

describe('the Sun entering a gate', () => {
  it('moves from gate 11 into gate 10 after 17 December 2026', () => {
    expect(eventOf(upcomingEvents(tonight), 'sun-gate').name).toBe('gate 10, Treading');
  });

  it('lands within 0.01° of a gate boundary', () => {
    const misses = eventsOfKind('sun-gate').map((e) => distanceToMultiple(sky(e.at).sun - GATE_START, GATE_SPAN));
    expect(Math.max(...misses)).toBeLessThan(0.01);
  });
});

describe('the Sun entering a solar term', () => {
  it('puts the December 2026 solstice on the 21st between 20:00 and 21:40 UTC', () => {
    const solstice = eventOf(upcomingEvents(tonight), 'solar-term');
    expect(solstice.name).toBe('Winter Solstice');
    expect(solstice.at.getTime()).toBeGreaterThanOrEqual(Date.UTC(2026, 11, 21, 20));
    expect(solstice.at.getTime()).toBeLessThanOrEqual(Date.UTC(2026, 11, 21, 21, 40));
  });

  it('wraps from 360° to 0° at the March equinox', () => {
    const equinox = eventOf(upcomingEvents(new Date(Date.UTC(2027, 2, 15))), 'solar-term');
    expect(equinox.name).toBe('Spring Equinox');
    expect(equinox.at.toISOString().slice(0, 10)).toBe('2027-03-20');
  });

  it('lands within 0.01° of a multiple of 15°', () => {
    const misses = eventsOfKind('solar-term').map((e) => distanceToMultiple(sky(e.at).sun, 15));
    expect(Math.max(...misses)).toBeLessThan(0.01);
  });
});

describe('new and full Moons', () => {
  const elongation = (date: Date): number => {
    const { sun, moon } = sky(date);
    return rev(moon - sun);
  };

  it('lands the new Moon within 0.05° of conjunction', () => {
    const misses = eventsOfKind('new-moon').map((e) => distanceToMultiple(elongation(e.at), 360));
    expect(Math.max(...misses)).toBeLessThan(0.05);
  });

  it('lands the full Moon within 0.05° of opposition', () => {
    const misses = eventsOfKind('full-moon').map((e) => Math.abs(elongation(e.at) - 180));
    expect(Math.max(...misses)).toBeLessThan(0.05);
  });

  it('names them for the page', () => {
    const events = upcomingEvents(tonight);
    expect([eventOf(events, 'new-moon').name, eventOf(events, 'full-moon').name]).toEqual(['new Moon', 'full Moon']);
  });
});

describe('meteor shower peaks', () => {
  it('gives the Ursids on 22 December 2026', () => {
    const peak = eventOf(upcomingEvents(tonight), 'meteor-peak');
    expect(peak).toEqual({ kind: 'meteor-peak', at: new Date(Date.UTC(2026, 11, 22)), name: 'the Ursids' });
  });

  it('carries over the new year to the Quadrantids', () => {
    const peak = eventOf(upcomingEvents(new Date(Date.UTC(2026, 11, 23))), 'meteor-peak');
    expect(peak).toEqual({ kind: 'meteor-peak', at: new Date(Date.UTC(2027, 0, 3)), name: 'the Quadrantids' });
  });

  it('skips a peak at exactly the starting instant', () => {
    const peak = eventOf(upcomingEvents(new Date(Date.UTC(2026, 11, 22))), 'meteor-peak');
    expect(peak.name).toBe('the Quadrantids');
  });
});

describe('every event in a range', () => {
  const events = eventsBetween(tonight, 60);
  const ofKind = (kind: SkyEventKind): SkyEvent[] => events.filter((e) => e.kind === kind);

  it('lists only events within the range, sorted by time', () => {
    const times = events.map((e) => e.at.getTime());
    const inside = times.every((t) => t > tonight.getTime() && t <= tonight.getTime() + 60 * DAY_MS);
    expect(inside && times.join() === [...times].sort((a, b) => a - b).join()).toBe(true);
  });

  it('holds each mansion the Moon enters in turn', () => {
    const names = ofKind('moon-mansion').map((e) => e.name);
    expect(names.slice(0, 3)).toEqual(['Revati', 'Ashwini', 'Bharani']);
  });

  it('holds two full Moons and two new Moons in 60 days', () => {
    expect([ofKind('full-moon').length, ofKind('new-moon').length]).toEqual([2, 2]);
  });

  it('holds each meteor peak in the range', () => {
    expect(ofKind('meteor-peak').map((e) => e.name)).toEqual(['the Ursids', 'the Quadrantids']);
  });

  it('starts with the same first events the coming-up list shows', () => {
    const first = upcomingEvents(tonight, 60).map((e) => `${e.kind} ${e.name}`);
    const firstOfEach = first.map((said) => events.find((e) => `${e.kind} ${e.name}` === said));
    expect(firstOfEach.every(Boolean)).toBe(true);
  });

  it('rejects a negative range', () => {
    expect(() => eventsBetween(tonight, -1)).toThrow(/horizon/i);
  });
});
