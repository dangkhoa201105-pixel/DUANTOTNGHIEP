import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { test } from "node:test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test("lucky spin rewards are idempotent and enforce three spins per Vietnam day", {
	skip: !testDatabaseUrl && "Set TEST_DATABASE_URL to a migrated, disposable PostgreSQL database.",
}, async () => {
	const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl! } } });
	const { playLuckySpin, LuckySpinDailyLimitError } = await import("../src/lib/services/lucky-spin-service");
	const suffix = randomUUID();
	const user = await prisma.user.create({
		data: { name: "Lucky Spin Integration", email: `lucky-spin-${suffix}@example.test`, passwordHash: "unused" },
	});

	try {
		await prisma.coinWallet.create({ data: { userId: user.id, balance: 100 } });
		const now = new Date("2026-12-07T04:00:00.000Z");
		const first = await playLuckySpin({
			userId: user.id,
			idempotencyKey: `spin-${suffix}-1`,
			now,
			roll: 9_999,
		}, prisma);
		assert.equal(first.spin.rewardCoins, 0);
		assert.equal(first.spin.rewardVoucherPercent, 20);
		assert.match(first.spin.rewardVoucherCode ?? "", /^BN[A-F0-9]{24}$/);
		assert.equal(first.spin.attempt, 1);
		assert.equal((await prisma.coinWallet.findUniqueOrThrow({ where: { userId: user.id } })).balance, 100);
		const spinVoucher = await prisma.voucher.findUniqueOrThrow({
			where: { code: first.spin.rewardVoucherCode! },
		});
		assert.equal(spinVoucher.assignedUserId, user.id);
		assert.equal(spinVoucher.type, "PERCENT");
		assert.equal(spinVoucher.value, 20);
		assert.equal(spinVoucher.usageLimit, 1);
		assert.equal(spinVoucher.minSubtotal, 0);
		assert.equal(spinVoucher.maxDiscount, null);
		assert.equal(spinVoucher.expiresAt?.getTime(), now.getTime() + 30 * 24 * 60 * 60 * 1000);

		const retry = await playLuckySpin({
			userId: user.id,
			idempotencyKey: `spin-${suffix}-1`,
			now,
			roll: 0,
		}, prisma);
		assert.equal(retry.replayed, true);
		assert.equal(retry.spin.id, first.spin.id);
		assert.equal(await prisma.coinTransaction.count({ where: { sourceId: first.spin.id, sourceType: "LUCKY_SPIN" } }), 1);

		await playLuckySpin({ userId: user.id, idempotencyKey: `spin-${suffix}-2`, now, roll: 0 }, prisma);
		await playLuckySpin({ userId: user.id, idempotencyKey: `spin-${suffix}-3`, now, roll: 3_500 }, prisma);
		await assert.rejects(
			playLuckySpin({ userId: user.id, idempotencyKey: `spin-${suffix}-4`, now, roll: 9_999 }, prisma),
			LuckySpinDailyLimitError,
		);
		assert.equal(await prisma.luckySpin.count({ where: { userId: user.id } }), 3);
		assert.equal((await prisma.coinWallet.findUniqueOrThrow({ where: { userId: user.id } })).balance, 115);
	} finally {
		await prisma.coinTransaction.deleteMany({ where: { userId: user.id, sourceType: "LUCKY_SPIN" } });
		await prisma.luckySpin.deleteMany({ where: { userId: user.id } });
		await prisma.voucher.deleteMany({ where: { assignedUserId: user.id } });
		await prisma.coinWallet.delete({ where: { userId: user.id } });
		await prisma.user.delete({ where: { id: user.id } });
		await prisma.$disconnect();
	}
});
