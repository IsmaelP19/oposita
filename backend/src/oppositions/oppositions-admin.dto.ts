import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Trim, TrimToNull } from '../common/transforms.js';
import { QuestionType } from '../generated/prisma/enums.js';

export class SaveOppositionDto {
  @Trim()
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  slug: string;

  @Trim()
  @IsString()
  @Length(3, 200)
  name: string;

  @Trim()
  @IsString()
  @Length(2, 200)
  organization: string;

  @IsInt()
  @Min(2000)
  @Max(2100)
  year: number;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(40)
  group?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(100)
  officialReference?: string | null;

  /** Rendered as a link, so only http(s) is accepted. */
  @IsOptional()
  @TrimToNull()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1000)
  officialUrl?: string | null;

  @IsInt()
  @Min(2)
  @Max(6)
  optionsPerQuestion: number;

  @IsBoolean()
  isPublished: boolean;
}

export class SaveTopicDto {
  @IsInt()
  @Min(1)
  @Max(999)
  number: number;

  @Trim()
  @IsString()
  @Length(2, 300)
  title: string;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  /** Study notes in Markdown. Empty leaves the topic without them. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(50_000)
  summary?: string;
}

export class ExamSectionDto {
  @Trim()
  @IsString()
  @Length(1, 100)
  name: string;

  @IsEnum(QuestionType)
  questionType: QuestionType;

  @IsInt()
  @Min(1)
  @Max(300)
  questionCount: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  pointsPerQuestion: number;
}

export class SaveExamConfigurationDto {
  @Trim()
  @IsString()
  @Length(2, 120)
  name: string;

  @IsBoolean()
  isDefault: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes?: number | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1000)
  maxScore: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000)
  passScore: number;

  @IsInt()
  @Min(0)
  @Max(10)
  penaltyNumerator: number;

  @IsInt()
  @Min(1)
  @Max(10)
  penaltyDenominator: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ExamSectionDto)
  sections: ExamSectionDto[];
}
