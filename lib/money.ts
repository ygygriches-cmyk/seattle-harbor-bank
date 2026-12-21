/** Convert a monetary amount to integer cents for exact addition/subtraction. */
export const toCents = (amount: number) => Math.round((amount + Number.EPSILON) * 100);
export const fromCents = (cents: number) => cents / 100;

export function sumMoney(amounts: number[]) {
  return fromCents(amounts.reduce((total, amount) => total + toCents(amount), 0));
}

export function computeBalance(opening: number, txns: { type: string; amount: number }[]) {
  const cents = txns.reduce(
    (balance, t) => balance + (t.type === "CREDIT" ? toCents(t.amount) : -toCents(t.amount)),
    toCents(opening)
  );
  return fromCents(cents);
}
