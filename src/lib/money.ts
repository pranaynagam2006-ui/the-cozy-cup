export function formatMoneyMinorUnits(
  amountMinor: number,
  currency: string | null,
): string {
  if (!currency) return "Currency not configured";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}
