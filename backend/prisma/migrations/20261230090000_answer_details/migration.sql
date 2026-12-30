-- CreateEnum
CREATE TYPE "Confidence" AS ENUM ('SURE', 'UNSURE', 'GUESS');

-- CreateEnum
CREATE TYPE "MistakeReason" AS ENUM ('UNKNOWN', 'MISREAD', 'CONFUSED');

-- AlterTable
ALTER TABLE "TestSession" ADD COLUMN "fromMemory" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "TestSessionQuestion" ADD COLUMN "confidence" "Confidence",
ADD COLUMN "mistakeReason" "MistakeReason",
ADD COLUMN "mistakeReasonAt" TIMESTAMPTZ(3);
