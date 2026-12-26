-- Study notes of each topic.
ALTER TABLE "Topic" ADD COLUMN     "summary" TEXT;

-- Exam day of each user, which limits the reviews.
CREATE TABLE "ExamDate" (
    "userId" UUID NOT NULL,
    "oppositionId" UUID NOT NULL,
    "examOn" DATE NOT NULL,
    "isEstimated" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ExamDate_pkey" PRIMARY KEY ("userId","oppositionId")
);
CREATE INDEX "ExamDate_oppositionId_idx" ON "ExamDate"("oppositionId");
ALTER TABLE "ExamDate" ADD CONSTRAINT "ExamDate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamDate" ADD CONSTRAINT "ExamDate_oppositionId_fkey" FOREIGN KEY ("oppositionId") REFERENCES "Opposition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No exam date yet, so both days are the same.
ALTER TABLE "UserQuestionProgress" ADD COLUMN     "idealDueOn" DATE;
UPDATE "UserQuestionProgress" SET "idealDueOn" = "dueOn";

-- From a generated question to the page it comes from.
ALTER TABLE "Question" ADD COLUMN     "sourcePage" INTEGER;
ALTER TABLE "TestSessionQuestion" ADD COLUMN     "documentId" UUID,
ADD COLUMN     "sourcePage" INTEGER;
UPDATE "TestSessionQuestion" sq SET "documentId" = q."documentId"
FROM "Question" q WHERE q.id = sq."questionId" AND q."documentId" IS NOT NULL;
CREATE INDEX "TestSessionQuestion_documentId_idx" ON "TestSessionQuestion"("documentId");
ALTER TABLE "TestSessionQuestion" ADD CONSTRAINT "TestSessionQuestion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "TopicDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;
