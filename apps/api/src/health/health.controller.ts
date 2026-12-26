import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService, type HealthReport } from './health.service.js';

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
