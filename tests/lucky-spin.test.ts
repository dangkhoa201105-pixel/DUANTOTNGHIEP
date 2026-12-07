import assert from "node:assert/strict";
import test from "node:test";
import {
	getLuckySpinReward,
	getLuckySpinStopAngle,
	getVietnamDayKey,
	luckySpinRewards,
} from "../src/lib/lucky-spin";

test("lucky spin reward ranges cover all rolls with the configured probabilities", () => {
	assert.equal(luckySpinRewards.reduce((sum, reward) => sum + reward.probability, 0), 100);
	assert.deepEqual(
		[0, 3_499, 3_500, 5_999, 6_000, 7_799, 7_800, 8_999, 9_000, 9_599, 9_600, 9_899, 9_900, 9_949, 9_950, 9_989, 9_990, 9_999]
			.map((roll) => {
				const reward = getLuckySpinReward(roll);
				return reward.kind === "COINS" ? `${reward.coins} xu` : `voucher ${reward.percent}%`;
			}),
		["5 xu", "5 xu", "10 xu", "10 xu", "25 xu", "25 xu", "50 xu", "50 xu",
			"100 xu", "100 xu", "200 xu", "200 xu", "500 xu", "500 xu",
			"voucher 10%", "voucher 10%", "voucher 20%", "voucher 20%"],
	);
	assert.deepEqual(
		luckySpinRewards.map(({ label, probability }) => [label, probability]),
		[
			["5 xu", 35], ["10 xu", 25], ["25 xu", 18], ["50 xu", 12], ["100 xu", 6],
			["200 xu", 3], ["500 xu", 0.5], ["Voucher giảm 10%", 0.4], ["Voucher giảm 20%", 0.1],
		],
	);
	assert.throws(() => getLuckySpinReward(-1), { message: "INVALID_LUCKY_SPIN_ROLL" });
	assert.throws(() => getLuckySpinReward(10_000), { message: "INVALID_LUCKY_SPIN_ROLL" });
	assert.throws(() => getLuckySpinReward(1.5), { message: "INVALID_LUCKY_SPIN_ROLL" });
});

test("wheel landing angles center each configured prize segment", () => {
	assert.equal(getLuckySpinStopAngle(5), 297);
	assert.equal(getLuckySpinStopAngle(10), 189);
	assert.equal(getLuckySpinStopAngle(25), 111.6);
	assert.equal(getLuckySpinStopAngle(50), 57.6);
	assert.equal(getLuckySpinStopAngle(100), 25.2);
	assert.equal(getLuckySpinStopAngle(200), 9);
	assert.equal(getLuckySpinStopAngle(500), 2.7);
	assert.equal(getLuckySpinStopAngle(0, 10), 1.08);
	assert.equal(getLuckySpinStopAngle(0, 20), 0.18);
	assert.throws(() => getLuckySpinStopAngle(2), { message: "UNKNOWN_LUCKY_SPIN_REWARD" });
});

test("daily spin boundaries follow Vietnam local midnight", () => {
	assert.equal(getVietnamDayKey(new Date("2026-12-06T16:59:59.000Z")), "2026-12-06");
	assert.equal(getVietnamDayKey(new Date("2026-12-06T17:00:00.000Z")), "2026-12-07");
	assert.throws(() => getVietnamDayKey(new Date("invalid")), { message: "INVALID_LUCKY_SPIN_DATE" });
});
