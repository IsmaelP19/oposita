import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { PageQuery } from '../common/pagination.js';
import {
  Confidence,
  MistakeReason,
  SessionMode,
  SessionStatus,
} from '../generated/prisma/enums.js';
import { TEXT_LIMITS } from '../import/import-validation.js';
import { hasFixedLength, MAX_PRACTICE_QUESTIONS } from './session-rules.js';

export class CreateSessionDto {
  @IsUUID()
  oppositionId: string;

  @IsEnum(SessionMode)
  mode: SessionMode;

  @ValidateIf((dto: CreateSessionDto) => dto.mode === SessionMode.TOPICS)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  topicIds?: string[];

  /** Practical case to take, whole and in its original order. */
  @ValidateIf((dto: CreateSessionDto) => dto.mode === SessionMode.CASE)
  @IsString()
  @Length(1, TEXT_LIMITS.caseName)
  caseName?: string;

  /** Upper limit: the test is shorter when fewer questions are available. */
  @ValidateIf((dto: CreateSessionDto) => !hasFixedLength(dto.mode))
  @IsInt()
  @Min(1)
  @Max(MAX_PRACTICE_QUESTIONS)
  questionCount?: number;

  /** False presents the questions in syllabus order. */
  @IsOptional()
  @IsBoolean()
  randomOrder?: boolean;

  /** Only questions the user has never answered. */
  @IsOptional()
  @IsBoolean()
  onlyNew?: boolean;

  /** Hides the options until the user asks for them. Ignored in exams. */
  @IsOptional()
  @IsBoolean()
  fromMemory?: boolean;

  /** The default exam of the opposition when omitted. */
  @IsOptional()
  @IsUUID()
  examConfigurationId?: string;
}

export class AnswerDto {
  /** Position in the options as shown. Null leaves it blank for now. */
  @ValidateIf((dto: AnswerDto) => dto.selectedIndex !== null)
  @IsInt()
  @Min(0)
  selectedIndex: number | null;

  @IsOptional()
  @IsEnum(Confidence)
  confidence?: Confidence | null;
}

export class MistakeReasonDto {
  /** Null removes it. */
  @ValidateIf((dto: MistakeReasonDto) => dto.reason !== null)
  @IsEnum(MistakeReason)
  reason: MistakeReason | null;
}

export class ListSessionsQuery extends PageQuery {
  @IsUUID()
  oppositionId: string;

  @IsOptional()
  @IsEnum(SessionMode)
  mode?: SessionMode;

  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;
}
