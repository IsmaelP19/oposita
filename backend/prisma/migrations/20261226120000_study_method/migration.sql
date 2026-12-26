-- AlterEnum
ALTER TYPE "SessionMode" ADD VALUE 'INITIAL';

-- Spaced repetition: the streak becomes the level, and each question gets the day of its next review.
ALTER TABLE "UserQuestionProgress" RENAME COLUMN "correctStreak" TO "level";
ALTER TABLE "UserQuestionProgress" ADD COLUMN     "dueOn" DATE;

-- Streaks could grow in one afternoon, so existing progress starts no higher than its status.
UPDATE "UserQuestionProgress"
SET "level" = LEAST("level", CASE WHEN "status" = 'CONSOLIDATED' THEN 3 ELSE 2 END);
UPDATE "UserQuestionProgress"
SET "dueOn" = (COALESCE("lastAnsweredAt", "updatedAt") AT TIME ZONE 'Europe/Madrid')::date
  + (ARRAY[0, 1, 3, 7])["level" + 1];

-- Whether the user already knew the question when the test started.
ALTER TABLE "TestSessionQuestion" ADD COLUMN     "seenBefore" BOOLEAN NOT NULL DEFAULT false;
UPDATE "TestSessionQuestion" sq
SET "seenBefore" = true
FROM "TestSession" s
WHERE s.id = sq."sessionId"
  AND EXISTS (
    SELECT 1
    FROM "TestSessionQuestion" earlier
    JOIN "TestSession" e ON e.id = earlier."sessionId"
    WHERE earlier."questionId" = sq."questionId"
      AND e."userId" = s."userId"
      AND e."startedAt" < s."startedAt"
      AND (earlier."answeredAt" IS NOT NULL OR e.status = 'COMPLETED')
  );
