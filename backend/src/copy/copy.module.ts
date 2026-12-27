import { Body, Controller, Get, HttpCode, Module, Post } from '@nestjs/common';
import {
  AdminOnly,
  CurrentUser,
  type CurrentUserData,
} from '../auth/auth.decorators.js';
import { CopyService } from './copy.service.js';

/** Only for administrators, because the file has the bank with its answers. */
@AdminOnly()
@Controller('copy')
export class CopyController {
  constructor(private readonly copies: CopyService) {}

  @Get()
  export(@CurrentUser() user: CurrentUserData) {
    return this.copies.export(user.id);
  }

  @Post()
  @HttpCode(200)
  restore(@CurrentUser() user: CurrentUserData, @Body() file: unknown) {
    return this.copies.restore(user.id, file);
  }

  /** Joins the progress of another device with the one here. */
  @Post('merge')
  @HttpCode(200)
  merge(@CurrentUser() user: CurrentUserData, @Body() file: unknown) {
    return this.copies.merge(user.id, file);
  }
}

@Module({
  controllers: [CopyController],
  providers: [CopyService],
  exports: [CopyService],
})
export class CopyModule {}
