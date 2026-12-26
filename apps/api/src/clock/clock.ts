import { Injectable } from '@nestjs/common';

/** The only place that reads the server time. Never call `new Date()` for "now" elsewhere. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
