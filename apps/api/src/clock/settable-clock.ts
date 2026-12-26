import { Clock } from './clock.js';

/** A clock that stands still until it is moved. Tests use it to reproduce an exact time. */
export class SettableClock extends Clock {
  private current: Date;

  constructor(time: string) {
    super();
    this.current = parseTime(time);
  }

  override now(): Date {
    return new Date(this.current);
  }

  set(time: string): void {
    this.current = parseTime(time);
  }
}

function parseTime(time: string): Date {
  const date = new Date(time);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid time: ${time}`);
  }

  return date;
}
