-- AlterEnum
ALTER TYPE "SessionMode" ADD VALUE 'CASE';

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "caseName" TEXT,
ADD COLUMN     "casePosition" INTEGER;

-- CreateIndex
CREATE INDEX "Question_oppositionId_caseName_idx" ON "Question"("oppositionId", "caseName");
