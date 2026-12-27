-- Questions that a user found wrong, for the administrator to review.
CREATE TABLE "QuestionReport" (
    "userId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "note" TEXT,
    "reportedAt" TIMESTAMPTZ(3) NOT NULL,
    "resolvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "QuestionReport_pkey" PRIMARY KEY ("userId","questionId")
);
CREATE INDEX "QuestionReport_questionId_idx" ON "QuestionReport"("questionId");
ALTER TABLE "QuestionReport" ADD CONSTRAINT "QuestionReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionReport" ADD CONSTRAINT "QuestionReport_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
