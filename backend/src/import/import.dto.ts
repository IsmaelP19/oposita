import { Allow, IsBoolean, IsUUID } from 'class-validator';

export class PreviewImportDto {
  @IsUUID()
  oppositionId: string;

  /** Raw file content. Checked by validateImportFile, which explains errors. */
  @Allow()
  file: unknown;
}

export class CommitImportDto extends PreviewImportDto {
  /** Import the valid rows even if others have errors. */
  @IsBoolean()
  skipInvalid: boolean;
}
