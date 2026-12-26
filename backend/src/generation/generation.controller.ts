import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminOnly, Public } from '../auth/auth.decorators.js';
import {
  GenerateDto,
  HeartbeatDto,
  JobFailureDto,
  JobResultDto,
} from './generation.dto.js';
import { GenerationService } from './generation.service.js';
import { GeneratorGuard } from './generator.guard.js';

@AdminOnly()
@Controller('admin')
export class GenerationController {
  constructor(private readonly generation: GenerationService) {}

  /** Documents of a topic, with the progress of their questions. */
  @Get('topics/:id/documents')
  material(@Param('id', ParseUUIDPipe) topicId: string) {
    return this.generation.material(topicId);
  }

  @Post('documents/:id/generations')
  generate(
    @Param('id', ParseUUIDPipe) documentId: string,
    @Body() dto: GenerateDto,
  ) {
    return this.generation.request(documentId, dto.count);
  }

  @Post('generations/:batchId/cancel')
  @HttpCode(204)
  cancel(@Param('batchId', ParseUUIDPipe) batchId: string) {
    return this.generation.cancel(batchId);
  }

  @Post('generations/:batchId/retry')
  @HttpCode(204)
  retry(@Param('batchId', ParseUUIDPipe) batchId: string) {
    return this.generation.retry(batchId);
  }
}

/** Used by the program in generator/, which runs outside Docker. */
@Public()
@UseGuards(GeneratorGuard)
@Controller('generator')
export class GeneratorController {
  constructor(private readonly generation: GenerationService) {}

  @Post('heartbeat')
  @HttpCode(204)
  heartbeat(@Body() dto: HeartbeatDto) {
    return this.generation.heartbeat(dto);
  }

  @Post('jobs/claim')
  @HttpCode(200)
  async claim() {
    return { job: await this.generation.claim() };
  }

  @Post('jobs/:id/result')
  @HttpCode(200)
  result(@Param('id', ParseUUIDPipe) id: string, @Body() dto: JobResultDto) {
    return this.generation.complete(id, dto.questions);
  }

  @Post('jobs/:id/failure')
  @HttpCode(204)
  failure(@Param('id', ParseUUIDPipe) id: string, @Body() dto: JobFailureDto) {
    return this.generation.fail(id, dto);
  }
}
