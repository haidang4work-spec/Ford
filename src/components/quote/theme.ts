import type { GiftLine } from '@/lib/quote/types';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';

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
