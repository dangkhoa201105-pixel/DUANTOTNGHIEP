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
		[0, 44, 45, 79, 80, 94, 95, 98, 99].map((roll) => getLuckySpinReward(roll).coins),
		[0, 0, 1, 1, 5, 5, 10, 10, 50],
	);
	assert.throws(() => getLuckySpinReward(-1), { message: "INVALID_LUCKY_SPIN_ROLL" });
	assert.throws(() => getLuckySpinReward(100), { message: "INVALID_LUCKY_SPIN_ROLL" });
	assert.throws(() => getLuckySpinReward(1.5), { message: "INVALID_LUCKY_SPIN_ROLL" });
});

test("wheel landing angles center each configured prize segment", () => {
	assert.equal(getLuckySpinStopAngle(0), 279);
	assert.equal(getLuckySpinStopAngle(1), 135);
	assert.equal(getLuckySpinStopAngle(5), 45);
	assert.equal(getLuckySpinStopAngle(10), 10.8);
	assert.equal(getLuckySpinStopAngle(50), 1.8);
	assert.throws(() => getLuckySpinStopAngle(2), { message: "UNKNOWN_LUCKY_SPIN_REWARD" });
});

test("daily spin boundaries follow Vietnam local midnight", () => {
	assert.equal(getVietnamDayKey(new Date("2026-12-06T16:59:59.000Z")), "2026-12-06");
	assert.equal(getVietnamDayKey(new Date("2026-12-06T17:00:00.000Z")), "2026-12-07");
	assert.throws(() => getVietnamDayKey(new Date("invalid")), { message: "INVALID_LUCKY_SPIN_DATE" });
});
