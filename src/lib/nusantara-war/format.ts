// Game money: Rp with no decimals, like formatRupiah, but Rp0 stays Rp0 (formatRupiah shows 0 as "fee to be announced").
export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}
