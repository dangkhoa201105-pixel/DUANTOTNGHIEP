CREATE TABLE "LuckySpin" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "dayKey" TEXT NOT NULL,
  "attempt" INTEGER NOT NULL,
  "rewardCoins" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL DEFAULT 0,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LuckySpin_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LuckySpin_attempt_check" CHECK ("attempt" BETWEEN 1 AND 3),
  CONSTRAINT "LuckySpin_rewardCoins_check" CHECK ("rewardCoins" IN (0, 1, 5, 10, 50)),
  CONSTRAINT "LuckySpin_balanceAfter_check" CHECK ("balanceAfter" >= 0)
);

CREATE UNIQUE INDEX "LuckySpin_idempotencyKey_key" ON "LuckySpin"("idempotencyKey");
CREATE UNIQUE INDEX "LuckySpin_userId_dayKey_attempt_key" ON "LuckySpin"("userId", "dayKey", "attempt");
CREATE INDEX "LuckySpin_userId_createdAt_idx" ON "LuckySpin"("userId", "createdAt");

ALTER TABLE "LuckySpin"
  ADD CONSTRAINT "LuckySpin_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
