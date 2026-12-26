import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { Clock } from './clock.js';
import { ClockModule } from './clock.module.js';
import { SettableClock } from './settable-clock.js';

describe('SettableClock', () => {
  it('stands still and moves only when it is set', () => {
    const clock = new SettableClock('2026-12-31T23:59:59+06:00');
    expect(clock.now().toISOString()).toBe('2026-12-31T17:59:59.000Z');

    clock.set('2027-01-01T00:00:00+06:00');
    expect(clock.now().toISOString()).toBe('2026-12-31T18:00:00.000Z');
  });

  it('rejects a time that is not valid', () => {
    expect(() => new SettableClock('tomorrow')).toThrow('Invalid time');
  });

  it('can replace the real clock in a Nest module', async () => {
    const clock = new SettableClock('2027-01-12T19:00:00+06:00');
    const module = await Test.createTestingModule({ imports: [ClockModule] })
      .overrideProvider(Clock)
      .useValue(clock)
      .compile();

    expect(module.get(Clock).now()).toEqual(clock.now());
  });
});
