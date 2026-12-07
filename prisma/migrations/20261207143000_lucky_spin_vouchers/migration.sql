ALTER TABLE "Voucher"
  ADD COLUMN "assignedUserId" TEXT;

CREATE INDEX "Voucher_assignedUserId_idx" ON "Voucher"("assignedUserId");

ALTER TABLE "Voucher"
  ADD CONSTRAINT "Voucher_assignedUserId_fkey"
  FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LuckySpin"
  ADD COLUMN "rewardVoucherPercent" INTEGER,
  ADD COLUMN "rewardVoucherCode" TEXT;

ALTER TABLE "LuckySpin"
  DROP CONSTRAINT "LuckySpin_rewardCoins_check",
  ADD CONSTRAINT "LuckySpin_rewardCoins_check"
    CHECK ("rewardCoins" IN (0, 1, 5, 10, 25, 50, 100, 200, 500)),
  ADD CONSTRAINT "LuckySpin_rewardVoucherPercent_check"
    CHECK ("rewardVoucherPercent" IS NULL OR "rewardVoucherPercent" IN (10, 20)),
  ADD CONSTRAINT "LuckySpin_rewardVoucher_check"
    CHECK (
      ("rewardVoucherPercent" IS NULL AND "rewardVoucherCode" IS NULL)
      OR (
        "rewardCoins" = 0
        AND "rewardVoucherPercent" IS NOT NULL
        AND "rewardVoucherCode" IS NOT NULL
      )
    );
