/** Says what an entered code did. The server decides, because only it knows the promotions. */
export function describeCoupon(coupon: string, discountName: string | null): string {
  return discountName
    ? `Discount used: ${discountName}. Only the largest one counts.`
    : `${coupon} gives no discount for these seats.`;
}
