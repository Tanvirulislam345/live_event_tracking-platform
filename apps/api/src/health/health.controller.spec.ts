import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { HealthController } from './health.controller.js';
import { HealthService, type HealthReport } from './health.service.js';

async function createController(report: HealthReport) {
  const module = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: HealthService, useValue: { check: () => Promise.resolve(report) } }],
  }).compile();

  return module.get(HealthController);
}

describe('HealthController', () => {
  it('returns the report when everything is up', async () => {
    const report: HealthReport = { database: 'up', redis: 'up' };
    const controller = await createController(report);

    await expect(controller.getHealth()).resolves.toEqual(report);
  });

  it('answers 503 when one dependency is down', async () => {
    const controller = await createController({ database: 'up', redis: 'down' });

    await expect(controller.getHealth()).rejects.toThrow(ServiceUnavailableException);
  });
});
