-- What was removed, so that it does not come back from the copy of the iPhone.
CREATE TABLE "ProgressState" (
    "userId" UUID NOT NULL,
    "oppositionId" UUID NOT NULL,
    "resetBefore" TIMESTAMPTZ(3),
    "resetChangedAt" TIMESTAMPTZ(3),
    "examDateRemovedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ProgressState_pkey" PRIMARY KEY ("userId","oppositionId")
);
CREATE INDEX "ProgressState_oppositionId_idx" ON "ProgressState"("oppositionId");
ALTER TABLE "ProgressState" ADD CONSTRAINT "ProgressState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgressState" ADD CONSTRAINT "ProgressState_oppositionId_fkey" FOREIGN KEY ("oppositionId") REFERENCES "Opposition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RemovedBookmark" (
    "userId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "removedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RemovedBookmark_pkey" PRIMARY KEY ("userId","questionId")
);
CREATE INDEX "RemovedBookmark_questionId_idx" ON "RemovedBookmark"("questionId");
ALTER TABLE "RemovedBookmark" ADD CONSTRAINT "RemovedBookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RemovedBookmark" ADD CONSTRAINT "RemovedBookmark_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
