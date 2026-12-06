export function mergePurchaseCartItems(
	current: Array<{ bookId: string; quantity: number }>,
	incoming: Array<{ bookId: string; quantity: number }>,
) {
	const quantities = new Map<string, number>();
	for (const item of [...current, ...incoming]) {
		quantities.set(item.bookId, Math.min(10, Math.max(quantities.get(item.bookId) ?? 0, item.quantity)));
	}
	return [...quantities].map(([bookId, quantity]) => ({ bookId, quantity }));
}

export function mergeRentalCartItems(
	current: Array<{ bookId: string }>,
	incoming: Array<{ bookId: string }>,
) {
	return [...new Set([...current, ...incoming].map((item) => item.bookId))].map((bookId) => ({ bookId }));
}
