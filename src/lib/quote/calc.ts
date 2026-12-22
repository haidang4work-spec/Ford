import {
  FEE_KEYS,
  type FeeContext,
  type FeeKey,
  type FeeLabels,
  type FeeLine,
  type GiftLine,
  type QuoteComputation,
  type QuoteInput,
} from './types';
import { DEFAULT_FEE_LABELS as DEFAULT_LABELS_FOR_VALIDATION } from './labels';

/** Tỷ lệ lệ phí trước bạ tính bằng basis point nguyên (12% → 1200). */
export function registrationTaxBasisPoints(ctx: FeeContext): number {
  const { category, region } = ctx;
  return category.lptbMode === 'province'
    ? Math.round(region.lptbRate * 10000 * category.lptbMultiplier)
    : Math.round(category.lptbFixedRate * 10000);
}

/** Số tiền tự tính cho từng khoản; BH vật chất là null khi tắt. */
export function autoFeeAmounts(ctx: FeeContext, specialPrice: number): Record<FeeKey, number | null> {
  const { category, region, physicalInsurance } = ctx;
  return {
    registration_tax: Math.round((ctx.lptbBasePrice * registrationTaxBasisPoints(ctx)) / 10000),
    plate: category.plateClass === 'car' ? region.plateFeeCar : region.plateFeeOther,
    civil_insurance: category.civilInsuranceFee,
    inspection: category.inspectionFee,
    physical_insurance: physicalInsurance.enabled
      ? Math.round((specialPrice * Math.round(physicalInsurance.rate * 10000)) / 10000)
      : null,
    road: category.roadFeeYear,
    service: ctx.registrationServiceFee,
  };
}

export function computeQuote(input: QuoteInput, labels: FeeLabels): QuoteComputation {
  const specialPrice = input.listPrice - input.discount;
  const auto = autoFeeAmounts(input.fees, specialPrice);

  const lines: FeeLine[] = FEE_KEYS.map((key) => {
    const autoAmount = auto[key];
    const override = autoAmount === null ? undefined : input.overrides[key];
    const overridden = override !== undefined;
    const amount = autoAmount === null ? null : overridden ? override : autoAmount;
    let document = labels[key].document;
    if (key === 'registration_tax' && amount === 0 && input.fees.category.lptbZeroNote) {
      document = input.fees.category.lptbZeroNote;
    }
    return { key, label: labels[key].label, document, amount, autoAmount, overridden };
  });

  const feesTotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
  const onRoad = specialPrice + feesTotal;
  return {
    lines,
    totals: {
      listPrice: input.listPrice,
      discount: input.discount,
      specialPrice,
      feesTotal,
      onRoad,
      deposit: input.deposit,
      remaining: onRoad - input.deposit,
    },
  };
}

/** Trả về các thông báo lỗi tiếng Việt (không trùng); rỗng nghĩa là hợp lệ. */
export function validateQuoteInput(input: QuoteInput): string[] {
  const errors = new Set<string>();
  const amounts = [input.listPrice, input.discount, input.deposit, ...Object.values(input.overrides)];
  if (amounts.some((n) => typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n))) {
    errors.add('Số tiền phải là số nguyên');
  }
  if (input.listPrice <= 0) errors.add('Giá xe phải lớn hơn 0');
  if (input.discount < 0) errors.add('Giảm giá không được âm');
  if (input.discount > input.listPrice) errors.add('Giảm giá không được lớn hơn giá xe');
  if (input.deposit < 0) errors.add('Tiền cọc không được âm');
  if (Object.values(input.overrides).some((n) => n < 0)) errors.add('Chi phí không được âm');

  const { totals } = computeQuote(input, DEFAULT_LABELS_FOR_VALIDATION);
  if (input.deposit > totals.onRoad) errors.add('Tiền cọc không được lớn hơn giá lăn bánh');
  return [...errors];
}

/**
 * Quà "có trị giá" phải có trị giá lớn hơn 0 (để trống thì bản báo giá in "TRỊ GIÁ 0"). Dùng chung
 * cho màn hình báo giá và máy chủ. Trả thông báo lỗi tiếng Việt (không trùng); rỗng nghĩa là hợp lệ.
 */
export function validateGifts(gifts: readonly GiftLine[]): string[] {
  const errors = new Set<string>();
  for (const g of gifts) {
    if (g.kind === 'valued' && (g.value === null || g.value <= 0)) errors.add(`Nhập trị giá cho quà ${g.name}`);
  }
  return [...errors];
}
