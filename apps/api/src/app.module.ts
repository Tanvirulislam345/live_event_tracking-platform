import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { CancellationsModule } from './modules/cancellations/cancellations.module.js';
import { FakeGatewayModule } from './modules/fake-gateway/fake-gateway.module.js';
import { HoldsModule } from './modules/holds/holds.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { SeatMapModule } from './modules/seat-map/seat-map.module.js';
import { RedisModule } from './redis/redis.module.js';

/** Everything the HTTP API needs. */
@Module({
  imports: [
    ConfigModule,
    ClockModule,
    DatabaseModule,
    RedisModule,
    HealthModule,
    AuthModule,
    HoldsModule,
    PaymentsModule,
    FakeGatewayModule,
    BookingsModule,
    CancellationsModule,
    SeatMapModule,
    ReportsModule,
  ],
})
export class AppModule {}
