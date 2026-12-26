/**
 * Splits a booking discount over the seats in proportion to their prices and returns the net prices.
 * Every share is rounded down first. The poisha left over go one each to the seats with the largest
 * remainders. On a tie the earlier seat gets it, so the prices must be in row and number order.
 */
export function splitDiscount(prices: number[], discount: number): number[] {
  const total = prices.reduce((sum, price) => sum + price, 0);
  if (total === 0) return prices;

  const shares = prices.map((price, index) => {
    const remainder = (discount * price) % total;
    return { index, remainder, amount: (discount * price - remainder) / total };
  });

  const leftover = discount - shares.reduce((sum, share) => sum + share.amount, 0);
  const extraPoishaFor = new Set(
    shares
      .toSorted((a, b) => b.remainder - a.remainder || a.index - b.index)
      .slice(0, leftover)
      .map((share) => share.index),
  );

  return prices.map((price, index) => {
    const share = (shares[index]?.amount ?? 0) + (extraPoishaFor.has(index) ? 1 : 0);
    return price - share;
  });
}
