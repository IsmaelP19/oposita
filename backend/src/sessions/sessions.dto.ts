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
import { SessionMode, SessionStatus } from '../generated/prisma/enums.js';
import { TEXT_LIMITS } from '../import/import-validation.js';

export const MAX_PRACTICE_QUESTIONS = 200;

/** Exams and practical cases always have a fixed set of questions. */
const hasChosenLength = (dto: CreateSessionDto) =>
  dto.mode !== SessionMode.EXAM && dto.mode !== SessionMode.CASE;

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
  @ValidateIf(hasChosenLength)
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

  /** The default exam of the opposition when omitted. */
  @IsOptional()
  @IsUUID()
  examConfigurationId?: string;
}

export class AnswerDto {
  /** Position in the options as shown. Null leaves an exam question blank. */
  @ValidateIf((dto: AnswerDto) => dto.selectedIndex !== null)
  @IsInt()
  @Min(0)
  selectedIndex: number | null;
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
