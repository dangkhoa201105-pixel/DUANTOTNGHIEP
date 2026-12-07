export const LUCKY_SPIN_DAILY_LIMIT = 3;
export const LUCKY_SPIN_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const LUCKY_SPIN_ROLL_RANGE = 10_000;

export const luckySpinRewards = [
	{ key: "coins-5", kind: "COINS", coins: 5, label: "5 xu", probability: 35, start: 0, end: 3_500 },
	{ key: "coins-10", kind: "COINS", coins: 10, label: "10 xu", probability: 25, start: 3_500, end: 6_000 },
	{ key: "coins-25", kind: "COINS", coins: 25, label: "25 xu", probability: 18, start: 6_000, end: 7_800 },
	{ key: "coins-50", kind: "COINS", coins: 50, label: "50 xu", probability: 12, start: 7_800, end: 9_000 },
	{ key: "coins-100", kind: "COINS", coins: 100, label: "100 xu", probability: 6, start: 9_000, end: 9_600 },
	{ key: "coins-200", kind: "COINS", coins: 200, label: "200 xu", probability: 3, start: 9_600, end: 9_900 },
	{ key: "coins-500", kind: "COINS", coins: 500, label: "500 xu", probability: 0.5, start: 9_900, end: 9_950 },
	{ key: "voucher-10", kind: "VOUCHER", percent: 10, label: "Voucher giảm 10%", probability: 0.4, start: 9_950, end: 9_990 },
	{ key: "voucher-20", kind: "VOUCHER", percent: 20, label: "Voucher giảm 20%", probability: 0.1, start: 9_990, end: 10_000 },
] as const;

export type LuckySpinReward = (typeof luckySpinRewards)[number];

export function getLuckySpinReward(roll: number): LuckySpinReward {
	if (!Number.isInteger(roll) || roll < 0 || roll >= LUCKY_SPIN_ROLL_RANGE) {
		throw new Error("INVALID_LUCKY_SPIN_ROLL");
	}
	const reward = luckySpinRewards.find(({ start, end }) => roll >= start && roll < end);
	if (!reward) throw new Error("LUCKY_SPIN_REWARD_NOT_CONFIGURED");
	return reward;
}

export function getLuckySpinStopAngle(coins: number, voucherPercent: number | null = null) {
	const reward = luckySpinRewards.find((item) =>
		item.kind === "COINS" ? item.coins === coins : item.percent === voucherPercent);
	if (!reward) throw new Error("UNKNOWN_LUCKY_SPIN_REWARD");
	const degreesBeforeReward = reward.start / LUCKY_SPIN_ROLL_RANGE * 360;
	const degrees = (reward.end - reward.start) / LUCKY_SPIN_ROLL_RANGE * 360;
	return Number(((360 - degreesBeforeReward - degrees / 2) % 360).toFixed(3));
}

export function getVietnamDayKey(date = new Date()) {
	if (!Number.isFinite(date.getTime())) throw new Error("INVALID_LUCKY_SPIN_DATE");
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: LUCKY_SPIN_TIME_ZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(date);
	const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
	return `${values.year}-${values.month}-${values.day}`;
}
