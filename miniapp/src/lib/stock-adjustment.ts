const MAX_STOCK = 2_147_483_647;

export function adjustedStock(current: number, amount: number, direction: -1 | 1): number | null {
  if (!Number.isInteger(current) || current < 0 || current > MAX_STOCK || !Number.isInteger(amount) || amount < 1) return null;
  const result = current + amount * direction;
  return result >= 0 && result <= MAX_STOCK ? result : null;
}
