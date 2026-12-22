import { addDaysIso } from "../dates";
import { toUpperVi } from "../text";
import { computeQuote } from "./calc";
import type {
  FeeLabels,
  FeeLine,
  GiftLine,
  QuoteInput,
  QuoteTotals,
} from "./types";

export interface QuoteSnapshot {
  version: 1;
  number: string | null;
  createdAt: string;
  validUntil: string;
  title: string;
  greeting: string;
  customer: { name: string | null; phone: string | null };
  car: {
    modelId: string;
    modelName: string;
    variantId: string;
    variantName: string;
    colorId: string | null;
    colorName: string | null;
    imageUrl: string | null;
  };
  region: { id: string; name: string };
  input: QuoteInput;
  labels: FeeLabels;
  lines: FeeLine[];
  totals: QuoteTotals;
  gifts: GiftLine[];
  consultant: {
    name: string;
    phone: string | null;
    zalo: string | null;
    title: string | null;
  };
  dealer: {
    name: string;
    address: string | null;
    hotline: string | null;
    logoUrl: string | null;
  };
  footerNote: string | null;
}

export interface BuildSnapshotArgs extends Pick<
  QuoteSnapshot,
  | "title"
  | "customer"
  | "car"
  | "region"
  | "input"
  | "labels"
  | "gifts"
  | "consultant"
  | "dealer"
  | "footerNote"
> {
  now: Date;
  validityDays: number;
  defaultGreeting: string;
  number?: string | null;
  createdAt?: string;
}

/** Hạn hiệu lực của báo giá: ngày lập + số ngày hiệu lực. */
export function quoteValidUntil(createdAt: string, validityDays: number): string {
  return addDaysIso(createdAt, validityDays);
}

export function buildSnapshot(a: BuildSnapshotArgs): QuoteSnapshot {
  const createdAt = a.createdAt ?? a.now.toISOString();
  const name = a.customer.name?.trim();
  const { lines, totals } = computeQuote(a.input, a.labels);
  return {
    version: 1,
    number: a.number ?? null,
    createdAt,
    validUntil: quoteValidUntil(createdAt, a.validityDays),
    title: a.title,
    greeting: name ? toUpperVi(name) : a.defaultGreeting,
    customer: a.customer,
    car: a.car,
    region: a.region,
    input: a.input,
    labels: a.labels,
    lines,
    totals,
    gifts: a.gifts,
    consultant: a.consultant,
    dealer: a.dealer,
    footerNote: a.footerNote,
  };
}

/** Tính lại lines/totals từ input + labels, bỏ qua mọi giá trị client đã gửi. */
export function recomputeSnapshot(s: QuoteSnapshot): QuoteSnapshot {
  const { lines, totals } = computeQuote(s.input, s.labels);
  return { ...s, lines, totals };
}
