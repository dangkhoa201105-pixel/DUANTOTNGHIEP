export const LUCKY_SPIN_DAILY_LIMIT = 3;
export const LUCKY_SPIN_TIME_ZONE = "Asia/Ho_Chi_Minh";

export const luckySpinRewards = [
	{ coins: 0, label: "Chúc may mắn lần sau", probability: 45, start: 0, end: 45 },
	{ coins: 1, label: "1 xu", probability: 35, start: 45, end: 80 },
	{ coins: 5, label: "5 xu", probability: 15, start: 80, end: 95 },
	{ coins: 10, label: "10 xu", probability: 4, start: 95, end: 99 },
	{ coins: 50, label: "50 xu", probability: 1, start: 99, end: 100 },
] as const;

export type LuckySpinReward = (typeof luckySpinRewards)[number];

export function getLuckySpinReward(roll: number): LuckySpinReward {
	if (!Number.isInteger(roll) || roll < 0 || roll >= 100) {
		throw new Error("INVALID_LUCKY_SPIN_ROLL");
	}
	const reward = luckySpinRewards.find(({ start, end }) => roll >= start && roll < end);
	if (!reward) throw new Error("LUCKY_SPIN_REWARD_NOT_CONFIGURED");
	return reward;
}

export function getLuckySpinStopAngle(coins: number) {
	let degreesBeforeReward = 0;
	for (const reward of luckySpinRewards) {
		const degrees = reward.probability * 3.6;
		if (reward.coins === coins) {
			return Number(((360 - degreesBeforeReward - degrees / 2) % 360).toFixed(3));
		}
		degreesBeforeReward += degrees;
	}
	throw new Error("UNKNOWN_LUCKY_SPIN_REWARD");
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
