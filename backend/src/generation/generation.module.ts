import { Module } from '@nestjs/common';
import {
  GenerationController,
  GeneratorController,
} from './generation.controller.js';
import { GenerationService } from './generation.service.js';

@Module({
  controllers: [GenerationController, GeneratorController],
  providers: [GenerationService],
})
export class GenerationModule {}
