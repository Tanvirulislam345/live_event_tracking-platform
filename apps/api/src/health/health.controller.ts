import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../modules/auth/access.decorators.js';
import { HealthService, type HealthReport } from './health.service.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async getHealth(): Promise<HealthReport> {
    const report = await this.healthService.check();
    const isHealthy = Object.values(report).every((status) => status === 'up');

    if (!isHealthy) {
      throw new ServiceUnavailableException(report);
    }

    return report;
  }
}
