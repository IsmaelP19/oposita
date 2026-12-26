-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "isGenerated" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "TestSessionQuestion" ADD COLUMN     "isGenerated" BOOLEAN NOT NULL DEFAULT false;

