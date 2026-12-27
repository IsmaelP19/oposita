-- Cards with a fact to remember, and every answer that each user gave.
CREATE TABLE "Card" (
    "id" UUID NOT NULL,
    "oppositionId" UUID NOT NULL,
    "topicId" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "front" TEXT NOT NULL,
    "back" TEXT NOT NULL,
    "source" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Card_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Card_oppositionId_externalId_key" ON "Card"("oppositionId", "externalId");
CREATE INDEX "Card_topicId_idx" ON "Card"("topicId");
ALTER TABLE "Card" ADD CONSTRAINT "Card_oppositionId_fkey" FOREIGN KEY ("oppositionId") REFERENCES "Opposition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Card" ADD CONSTRAINT "Card_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CardAnswer" (
    "userId" UUID NOT NULL,
    "cardId" UUID NOT NULL,
    "answeredAt" TIMESTAMPTZ(3) NOT NULL,
    "known" BOOLEAN NOT NULL,

    CONSTRAINT "CardAnswer_pkey" PRIMARY KEY ("userId","cardId","answeredAt")
);
CREATE INDEX "CardAnswer_cardId_idx" ON "CardAnswer"("cardId");
ALTER TABLE "CardAnswer" ADD CONSTRAINT "CardAnswer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CardAnswer" ADD CONSTRAINT "CardAnswer_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CardReport" (
    "userId" UUID NOT NULL,
    "cardId" UUID NOT NULL,
    "note" TEXT,
    "reportedAt" TIMESTAMPTZ(3) NOT NULL,
    "resolvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "CardReport_pkey" PRIMARY KEY ("userId","cardId")
);
CREATE INDEX "CardReport_cardId_idx" ON "CardReport"("cardId");
ALTER TABLE "CardReport" ADD CONSTRAINT "CardReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CardReport" ADD CONSTRAINT "CardReport_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE CASCADE ON UPDATE CASCADE;
