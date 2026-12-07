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
			roll: 99,
		}, prisma);
		assert.equal(first.spin.rewardCoins, 50);
		assert.equal(first.spin.attempt, 1);
		assert.equal((await prisma.coinWallet.findUniqueOrThrow({ where: { userId: user.id } })).balance, 150);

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
		await playLuckySpin({ userId: user.id, idempotencyKey: `spin-${suffix}-3`, now, roll: 45 }, prisma);
		await assert.rejects(
			playLuckySpin({ userId: user.id, idempotencyKey: `spin-${suffix}-4`, now, roll: 99 }, prisma),
			LuckySpinDailyLimitError,
		);
		assert.equal(await prisma.luckySpin.count({ where: { userId: user.id } }), 3);
		assert.equal((await prisma.coinWallet.findUniqueOrThrow({ where: { userId: user.id } })).balance, 151);
	} finally {
		await prisma.coinTransaction.deleteMany({ where: { userId: user.id, sourceType: "LUCKY_SPIN" } });
		await prisma.luckySpin.deleteMany({ where: { userId: user.id } });
		await prisma.coinWallet.delete({ where: { userId: user.id } });
		await prisma.user.delete({ where: { id: user.id } });
		await prisma.$disconnect();
	}
});
