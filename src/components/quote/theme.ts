import { formatDateVi } from '@/lib/dates';
import type { GiftLine } from '@/lib/quote/types';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { toUpperVi } from '@/lib/text';

export const QUOTE_COLORS = {
  title: '#FFF200',
  price: '#F8B133',
  special: '#E8B9B9',
  red: '#E21B1B',
  zeroTax: '#92D050',
  border: '#000000',
};

export function quoteVisibility(s: QuoteSnapshot): {
  discountRows: boolean;
  depositRows: boolean;
  gifts: boolean;
} {
  return {
    discountRows: s.totals.discount > 0,
    depositRows: s.totals.deposit > 0,
    gifts: s.gifts.length > 0,
  };
}

export function splitGifts(gifts: GiftLine[]): {
  accessories: GiftLine[];
  valued: GiftLine[];
} {
  return {
    accessories: gifts.filter((g) => g.kind === 'accessory'),
    valued: gifts.filter((g) => g.kind === 'valued'),
  };
}

/*
 * Các dòng chữ dùng chung cho bản xem trước (QuoteDocument) và bản Excel,
 * để mọi bản xuất giữ cùng một mẫu.
 */

function joinParts(parts: (string | null | false)[]): string {
  return parts.filter(Boolean).join(' · ');
}

/** ["Số: …" nếu có, "Ngày lập: dd/mm/yyyy"]. */
export function quoteDocInfo(s: QuoteSnapshot): string[] {
  return [s.number ? `Số: ${s.number}` : null, `Ngày lập: ${formatDateVi(s.createdAt)}`].filter(
    (p): p is string => p !== null,
  );
}

export function quoteCarLine(s: QuoteSnapshot): string {
  const name = toUpperVi(`${s.car.modelName} ${s.car.variantName}`);
  return s.car.colorName ? `${name} – ${s.car.colorName}` : name;
}

export function quoteConsultantLine(s: QuoteSnapshot): string {
  const c = s.consultant;
  return joinParts([c.title, c.name, c.phone && `SĐT: ${c.phone}`, c.zalo && `Zalo: ${c.zalo}`]);
}

export function quoteDealerLine(s: QuoteSnapshot): string {
  const d = s.dealer;
  return joinParts([d.name, d.address, d.hotline && `Hotline: ${d.hotline}`]);
}

export function quoteValidityLine(s: QuoteSnapshot): string {
  return `Báo giá có hiệu lực đến ${formatDateVi(s.validUntil)}`;
}
