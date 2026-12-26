import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Trim } from '../common/transforms.js';
import { MAX_MARKDOWN_CHARS } from './convert.js';

export class UploadQuery {
  @Trim()
  @IsString()
  @Length(1, 200)
  fileName: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99_999)
  from?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99_999)
  to?: number;
}

export class SaveDocumentDto {
  @Trim()
  @IsString()
  @Length(1, MAX_MARKDOWN_CHARS)
  markdown: string;
}
