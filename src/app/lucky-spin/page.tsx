"use client";

import { useEffect, useRef, useState, type TransitionEvent as ReactTransitionEvent } from "react";
import Link from "next/link";
import {
	getLuckySpinStopAngle,
	luckySpinRewards,
	type LuckySpinReward,
} from "@/lib/lucky-spin";
import styles from "./page.module.css";

type LuckySpinRecord = {
	id: string;
	dayKey: string;
	attempt: number;
	rewardCoins: number;
	createdAt: string;
};

type LuckySpinState = {
	balance: number;
	dailyLimit: number;
	used: number;
	remaining: number;
	dayKey: string;
	spins: LuckySpinRecord[];
};

function isLuckySpinRecord(value: unknown): value is LuckySpinRecord {
	return Boolean(value && typeof value === "object" &&
		"id" in value && typeof value.id === "string" &&
		"dayKey" in value && typeof value.dayKey === "string" &&
		"attempt" in value && typeof value.attempt === "number" && Number.isSafeInteger(value.attempt) &&
		"rewardCoins" in value && typeof value.rewardCoins === "number" && Number.isSafeInteger(value.rewardCoins) &&
		"createdAt" in value && typeof value.createdAt === "string");
}

function isLuckySpinState(value: unknown): value is LuckySpinState {
	return Boolean(value && typeof value === "object" &&
		"balance" in value && typeof value.balance === "number" && Number.isSafeInteger(value.balance) &&
		"dailyLimit" in value && typeof value.dailyLimit === "number" && Number.isSafeInteger(value.dailyLimit) &&
		"used" in value && typeof value.used === "number" && Number.isSafeInteger(value.used) &&
		"remaining" in value && typeof value.remaining === "number" && Number.isSafeInteger(value.remaining) &&
		"dayKey" in value && typeof value.dayKey === "string" &&
		"spins" in value && Array.isArray(value.spins) && value.spins.every(isLuckySpinRecord));
}

function getApiMessage(value: unknown, fallback: string) {
	return value && typeof value === "object" && "message" in value && typeof value.message === "string"
		? value.message
		: fallback;
}

function getLuckySpinState(payload: unknown): LuckySpinState {
	if (payload && typeof payload === "object" && "state" in payload && isLuckySpinState(payload.state)) {
		return payload.state;
	}
	if (isLuckySpinState(payload)) return payload;
	throw new Error("Phản hồi vòng quay không hợp lệ.");
}

function getSpin(payload: unknown): LuckySpinRecord {
	if (payload && typeof payload === "object" && "spin" in payload && isLuckySpinRecord(payload.spin)) {
		return payload.spin;
	}
	throw new Error("Không nhận được kết quả vòng quay.");
}

function getWheelBackground() {
	const colors = ["#dce9df", "#e7c982", "#b8d5c3", "#d9a06a", "#526f59"];
	const stops = luckySpinRewards.map((reward, index) =>
		`${colors[index]} ${reward.start * 3.6}deg ${reward.end * 3.6}deg`);
	return `conic-gradient(${stops.join(", ")})`;
}

function nextWheelRotation(currentRotation: number, coins: number) {
	const target = getLuckySpinStopAngle(coins);
	const remainder = ((target - (currentRotation % 360)) % 360 + 360) % 360;
	return currentRotation + 360 * 6 + remainder;
}

export default function LuckySpinPage() {
	const [state, setState] = useState<LuckySpinState | null>(null);
	const [loading, setLoading] = useState(true);
	const [requesting, setRequesting] = useState(false);
	const [spinning, setSpinning] = useState(false);
	const [loginRequired, setLoginRequired] = useState(false);
	const [error, setError] = useState("");
	const [result, setResult] = useState<LuckySpinRecord | null>(null);
	const [rotation, setRotation] = useState(0);
	const [refreshKey, setRefreshKey] = useState(0);
	const idempotencyKeyRef = useRef<string | null>(null);

	useEffect(() => {
		let active = true;
		void fetch("/api/lucky-spin", { cache: "no-store" }).then(async (response) => {
			const payload: unknown = await response.json().catch(() => null);
			if (response.status === 401) {
				if (active) setLoginRequired(true);
				return;
			}
			if (!response.ok) throw new Error(getApiMessage(payload, "Không thể tải trạng thái vòng quay."));
			const nextState = getLuckySpinState(payload);
			if (active) {
				setState(nextState);
				setError("");
			}
		}).catch((requestError: unknown) => {
			if (active) setError(requestError instanceof Error ? requestError.message : "Không thể tải trạng thái vòng quay.");
		}).finally(() => {
			if (active) setLoading(false);
		});
		return () => { active = false; };
	}, [refreshKey]);

	const startSpin = async () => {
		if (!state || state.remaining <= 0 || requesting || spinning) return;
		setRequesting(true);
		setError("");
		setResult(null);
		try {
			const idempotencyKey = idempotencyKeyRef.current ?? crypto.randomUUID();
			idempotencyKeyRef.current = idempotencyKey;
			const response = await fetch("/api/lucky-spin", {
				method: "POST",
				headers: { "Idempotency-Key": idempotencyKey },
				cache: "no-store",
			});
			const payload: unknown = await response.json().catch(() => null);
			if (response.status === 401) {
				idempotencyKeyRef.current = null;
				setLoginRequired(true);
				return;
			}
			if (!response.ok) {
				if (response.status === 400 || response.status === 409) idempotencyKeyRef.current = null;
				if (response.status === 409) {
					setLoading(true);
					setRefreshKey((value) => value + 1);
				}
				throw new Error(getApiMessage(payload, "Không thể quay lúc này."));
			}
			const spin = getSpin(payload);
			const nextState = getLuckySpinState(payload);
			idempotencyKeyRef.current = null;
			setState(nextState);
			setResult(spin);
			setSpinning(true);
			setRotation((current) => nextWheelRotation(current, spin.rewardCoins));
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : "Không thể quay lúc này.");
		} finally {
			setRequesting(false);
		}
	};

	const finishSpin = (event: ReactTransitionEvent<HTMLDivElement>) => {
		if (event.propertyName === "transform") setSpinning(false);
	};

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<Link className={styles.homeLink} href="/">← Trang chủ</Link>
				<Link href="/account/coins">Ví BookNest Xu</Link>
			</header>
			<section className={styles.panel}>
				<p className={styles.eyebrow}>MỖI NGÀY MỘT CHÚT MAY MẮN</p>
				<h1>Vòng quay may mắn</h1>
				<p className={styles.intro}>Quay miễn phí tối đa 3 lượt mỗi ngày và nhận BookNest Xu vào ví.</p>

				<div className={styles.wheelArea}>
					<span className={styles.pointer} aria-hidden="true">▼</span>
					<div
						className={styles.wheel}
						role="img"
						aria-label="Vòng quay may mắn, phần thưởng và xác suất được liệt kê bên dưới"
						style={{ background: getWheelBackground(), transform: `rotate(${rotation}deg)` }}
						onTransitionEnd={finishSpin}
					>
						<div className={styles.wheelCenter}>BOOK<br />NEST</div>
					</div>
				</div>

				<ul className={styles.rewardList} aria-label="Phần thưởng và xác suất">
					{luckySpinRewards.map((reward: LuckySpinReward) => (
						<li key={reward.coins}>
							<span>{reward.label}</span>
							<strong>{reward.probability}%</strong>
						</li>
					))}
				</ul>

				{loading ? (
					<p className={styles.feedback} role="status">Đang kiểm tra lượt quay...</p>
				) : loginRequired ? (
					<div className={styles.notice}>
						<p>Đăng nhập để xem số dư và sử dụng lượt quay.</p>
						<Link className={styles.spinButton} href="/login?next=%2Flucky-spin">Đăng nhập để quay</Link>
					</div>
				) : !state ? (
					<p className={styles.feedback} role="status">Chưa tải được thông tin lượt quay.</p>
				) : (
					<>
						<div className={styles.stats}>
							<div><span>Ví xu</span><strong>{state.balance.toLocaleString("vi-VN")} xu</strong></div>
							<div><span>Lượt còn lại hôm nay</span><strong>{state.remaining} / 3</strong></div>
						</div>
						<button
							className={styles.spinButton}
							type="button"
							onClick={() => void startSpin()}
							disabled={state.remaining <= 0 || requesting || spinning || Boolean(error)}
						>
							{requesting || spinning ? "Đang quay..." : state.remaining === 0 ? "Hết lượt hôm nay" : "Quay miễn phí"}
						</button>
					</>
				)}

				{error && (
					<div className={styles.error} role="alert">
						<p>{error}</p>
						<button type="button" onClick={() => {
							setError("");
							setLoading(true);
							setRefreshKey((value) => value + 1);
						}}>Tải lại</button>
					</div>
				)}
				{result && !spinning && (
					<p className={styles.result} role="status" aria-live="polite">
						{result.rewardCoins > 0
							? `Bạn nhận được ${result.rewardCoins} xu! Xu đã cộng vào ví.`
							: "Chúc may mắn lần sau! Hãy thử lại vào lượt tiếp theo."}
					</p>
				)}
				<p className={styles.note}>
					Mỗi tài khoản có tối đa 3 lượt mỗi ngày theo giờ Việt Nam. Kết quả được xác định và lưu ở máy chủ;
					100 xu tương đương 1.000đ giảm giá sách.
				</p>
			</section>
		</main>
	);
}
