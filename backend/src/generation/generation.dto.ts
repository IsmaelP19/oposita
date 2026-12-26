import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../common/transforms.js';
import { Difficulty } from '../generated/prisma/enums.js';

export const MAX_QUESTIONS_PER_REQUEST = 100;

export class GenerateDto {
  @IsInt()
  @Min(1)
  @Max(MAX_QUESTIONS_PER_REQUEST)
  count: number;
}

/** Only the shape is checked here. review.ts decides whether it is good enough. */
export class GeneratedQuestionDto {
  @Trim()
  @IsString()
  @MaxLength(20_000)
  statement: string;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  options: string[];

  @IsInt()
  @Min(0)
  correctIndex: number;

  @Trim()
  @IsString()
  @MaxLength(20_000)
  explanation: string;

  @IsString()
  @MaxLength(20_000)
  quote: string;

  @IsEnum(Difficulty)
  difficulty: Difficulty;

  /** Options that the second pass found right, without knowing the answer. */
  @IsArray()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  validOptions: number[];
}

export class JobResultDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => GeneratedQuestionDto)
  questions: GeneratedQuestionDto[];
}

export class JobFailureDto {
  @Trim()
  @IsString()
  @MaxLength(500)
  message: string;

  /** The job goes back to the queue: the problem is not in the job. */
  @IsBoolean()
  retry: boolean;
}

export class HeartbeatDto {
  /** First message of a generator that has just started. */
  @IsOptional()
  @IsBoolean()
  starting?: boolean;

  /** Why it is not working on jobs, to show it to the user. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notice?: string;
}
