import { randomBytes, randomInt } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
	getLuckySpinReward,
	getVietnamDayKey,
	LUCKY_SPIN_DAILY_LIMIT,
	LUCKY_SPIN_ROLL_RANGE,
} from "@/lib/lucky-spin";

export class LuckySpinDailyLimitError extends Error {
	constructor() {
		super("LUCKY_SPIN_DAILY_LIMIT");
		this.name = "LuckySpinDailyLimitError";
	}
}

export class LuckySpinConflictError extends Error {
	constructor() {
		super("LUCKY_SPIN_CONFLICT");
		this.name = "LuckySpinConflictError";
	}
}

function isPrismaError(error: unknown, code: string): error is Prisma.PrismaClientKnownRequestError {
	return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export async function getLuckySpinState(userId: string, now = new Date(), database: PrismaClient = prisma) {
	const dayKey = getVietnamDayKey(now);
	const [wallet, used, spins] = await Promise.all([
		database.coinWallet.findUnique({
			where: { userId },
			select: { balance: true },
		}),
		database.luckySpin.count({ where: { userId, dayKey } }),
		database.luckySpin.findMany({
			where: { userId },
			select: {
				id: true,
				dayKey: true,
				attempt: true,
				rewardCoins: true,
				rewardVoucherPercent: true,
				rewardVoucherCode: true,
				createdAt: true,
			},
			orderBy: { createdAt: "desc" },
			take: 20,
		}),
	]);
	return {
		balance: wallet?.balance ?? 0,
		dailyLimit: LUCKY_SPIN_DAILY_LIMIT,
		used,
		remaining: Math.max(0, LUCKY_SPIN_DAILY_LIMIT - used),
		dayKey,
		spins,
	};
}

export async function playLuckySpin(input: {
	userId: string;
	idempotencyKey: string;
	now?: Date;
	roll?: number;
}, database: PrismaClient = prisma) {
	const now = input.now ?? new Date();
	const dayKey = getVietnamDayKey(now);
	const idempotencyKey = `lucky-spin:${input.userId}:${input.idempotencyKey}`;
	const roll = input.roll ?? randomInt(LUCKY_SPIN_ROLL_RANGE);

	for (let retry = 0; retry < 3; retry += 1) {
		try {
			return await database.$transaction(async (tx) => {
				const previous = await tx.luckySpin.findUnique({ where: { idempotencyKey } });
				if (previous) return { spin: previous, replayed: true };

				const used = await tx.luckySpin.count({ where: { userId: input.userId, dayKey } });
				if (used >= LUCKY_SPIN_DAILY_LIMIT) throw new LuckySpinDailyLimitError();

				const reward = getLuckySpinReward(roll);
				let balanceAfter = 0;
				if (reward.kind === "COINS") {
					const wallet = await tx.coinWallet.upsert({
						where: { userId: input.userId },
						create: { userId: input.userId, balance: reward.coins },
						update: { balance: { increment: reward.coins } },
						select: { balance: true },
					});
					balanceAfter = wallet.balance;
				} else {
					const wallet = await tx.coinWallet.findUnique({
						where: { userId: input.userId },
						select: { balance: true },
					});
					balanceAfter = wallet?.balance ?? 0;
				}
				let rewardVoucherCode: string | null = null;
				if (reward.kind === "VOUCHER") {
					rewardVoucherCode = `BN${randomBytes(12).toString("hex").toUpperCase()}`;
					await tx.voucher.create({
						data: {
							code: rewardVoucherCode,
							description: `Voucher giảm ${reward.percent}% từ vòng quay may mắn`,
							type: "PERCENT",
							value: reward.percent,
							minSubtotal: 0,
							usageLimit: 1,
							startsAt: now,
							expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
							assignedUserId: input.userId,
						},
					});
				}
				const spin = await tx.luckySpin.create({
					data: {
						userId: input.userId,
						dayKey,
						attempt: used + 1,
						rewardCoins: reward.kind === "COINS" ? reward.coins : 0,
						rewardVoucherPercent: reward.kind === "VOUCHER" ? reward.percent : null,
						rewardVoucherCode,
						balanceAfter,
						idempotencyKey,
					},
				});

				if (reward.kind === "COINS") {
					await tx.coinTransaction.create({
						data: {
							userId: input.userId,
							type: "EARN",
							amount: reward.coins,
							balanceAfter,
							sourceType: "LUCKY_SPIN",
							sourceId: spin.id,
							idempotencyKey: `lucky-spin-earn:${spin.id}`,
							description: `Phần thưởng vòng quay may mắn: ${reward.coins} xu`,
						},
					});
				}
				return { spin, replayed: false };
			}, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
		} catch (error) {
			if (error instanceof LuckySpinDailyLimitError) throw error;
			if (isPrismaError(error, "P2034") && retry < 2) continue;
			if (isPrismaError(error, "P2002")) {
				const previous = await database.luckySpin.findUnique({ where: { idempotencyKey } });
				if (previous) return { spin: previous, replayed: true };
				const used = await database.luckySpin.count({
					where: { userId: input.userId, dayKey },
				});
				if (used >= LUCKY_SPIN_DAILY_LIMIT) throw new LuckySpinDailyLimitError();
				throw new LuckySpinConflictError();
			}
			if (isPrismaError(error, "P2034")) throw new LuckySpinConflictError();
			throw error;
		}
	}
	throw new LuckySpinConflictError();
}
