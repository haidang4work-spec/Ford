export const FEE_KEYS = [
  'registration_tax',
  'plate',
  'civil_insurance',
  'inspection',
  'physical_insurance',
  'road',
  'service',
] as const;
export type FeeKey = (typeof FEE_KEYS)[number];
export type FeeLabels = Record<FeeKey, { label: string; document: string }>;

export interface CategoryFees {
  lptbMode: 'province' | 'fixed';
  lptbMultiplier: number;
  lptbFixedRate: number;
  lptbZeroNote: string | null;
  plateClass: 'car' | 'other';
  civilInsuranceFee: number;
  inspectionFee: number;
  roadFeeYear: number;
}

export interface RegionFees {
  lptbRate: number;
  plateFeeCar: number;
  plateFeeOther: number;
}

export interface FeeContext {
  category: CategoryFees;
  region: RegionFees;
  lptbBasePrice: number;
  registrationServiceFee: number;
  physicalInsurance: { enabled: boolean; rate: number };
}

export interface QuoteInput {
  listPrice: number;
  discount: number;
  deposit: number;
  fees: FeeContext;
  overrides: Partial<Record<FeeKey, number>>;
}

export interface FeeLine {
  key: FeeKey;
  label: string;
  document: string;
  amount: number | null;
  autoAmount: number | null;
  overridden: boolean;
}

export interface QuoteTotals {
  listPrice: number;
  discount: number;
  specialPrice: number;
  feesTotal: number;
  onRoad: number;
  deposit: number;
  remaining: number;
}

export interface QuoteComputation {
  lines: FeeLine[];
  totals: QuoteTotals;
}

export interface GiftLine {
  name: string;
  kind: 'accessory' | 'valued';
  value: number | null;
}
