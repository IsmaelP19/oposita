import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { HealthController } from './health.controller.js';
import { ImportModule } from './import/import.module.js';
import { OppositionsModule } from './oppositions/oppositions.module.js';
import { CoreModule } from './prisma/core.module.js';
import { QuestionsModule } from './questions/questions.module.js';
import { SessionsModule } from './sessions/sessions.module.js';
import { StatsModule } from './stats/stats.module.js';

@Module({
  imports: [
    CoreModule,
    AuthModule,
    OppositionsModule,
    QuestionsModule,
    ImportModule,
    SessionsModule,
    StatsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
