import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { internalApiError } from "@/lib/http";
import {
	LuckySpinConflictError,
	LuckySpinDailyLimitError,
	getLuckySpinState,
	playLuckySpin,
} from "@/lib/services/lucky-spin-service";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
	const session = await getSession();
	if (!session) return NextResponse.json({ message: "Bạn chưa đăng nhập" }, { status: 401, headers: noStore });
	try {
		return NextResponse.json(await getLuckySpinState(session.userId), { headers: noStore });
	} catch (error) {
		return internalApiError(request, error, "Không thể tải trạng thái vòng quay");
	}
}

export async function POST(request: Request) {
	const session = await getSession();
	if (!session) return NextResponse.json({ message: "Bạn chưa đăng nhập" }, { status: 401, headers: noStore });
	const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
	if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
		return NextResponse.json({ message: "Idempotency-Key không hợp lệ" }, { status: 400, headers: noStore });
	}

	try {
		const result = await playLuckySpin({ userId: session.userId, idempotencyKey });
		const state = await getLuckySpinState(session.userId);
		const spin = {
			id: result.spin.id,
			dayKey: result.spin.dayKey,
			attempt: result.spin.attempt,
			rewardCoins: result.spin.rewardCoins,
			rewardVoucherPercent: result.spin.rewardVoucherPercent,
			rewardVoucherCode: result.spin.rewardVoucherCode,
			createdAt: result.spin.createdAt,
		};
		return NextResponse.json({ spin, replayed: result.replayed, state }, {
			status: result.replayed ? 200 : 201,
			headers: noStore,
		});
	} catch (error) {
		if (error instanceof LuckySpinDailyLimitError) {
			return NextResponse.json({
				code: "DAILY_LIMIT_REACHED",
				message: "Bạn đã dùng hết 3 lượt quay hôm nay. Hãy quay lại vào ngày mai.",
			}, { status: 409, headers: noStore });
		}
		if (error instanceof LuckySpinConflictError) {
			return NextResponse.json({
				code: "SPIN_CONFLICT",
				message: "Lượt quay vừa được xử lý ở nơi khác. Hãy tải lại trạng thái rồi thử lại.",
			}, { status: 409, headers: noStore });
		}
		return internalApiError(request, error, "Không thể thực hiện lượt quay");
	}
}
