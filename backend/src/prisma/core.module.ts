import { Global, Module } from '@nestjs/common';
import { ENV, loadEnvFiles, readEnv } from '../config/env.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [
    {
      provide: ENV,
      useFactory: () => {
        loadEnvFiles();
        return readEnv();
      },
    },
    PrismaService,
  ],
  exports: [ENV, PrismaService],
})
export class CoreModule {}
