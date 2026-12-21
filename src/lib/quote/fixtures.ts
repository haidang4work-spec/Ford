import type { QuoteInput } from './types';

/** Mẫu báo giá Mach-E do chủ dự án gửi; mọi con số phải khớp từng đồng. */
export const SAMPLE_MACH_E_INPUT: QuoteInput = {
  listPrice: 2_599_000_000,
  discount: 900_000_000,
  deposit: 50_000_000,
  fees: {
    category: {
      lptbMode: 'fixed',
      lptbFixedRate: 0,
      lptbMultiplier: 1,
      lptbZeroNote: 'Thuế trước bạ xe điện 0%',
      plateClass: 'car',
      civilInsuranceFee: 530_700,
      inspectionFee: 90_000,
      roadFeeYear: 1_560_000,
    },
    region: { lptbRate: 0.1, plateFeeCar: 14_000_000, plateFeeOther: 500_000 },
    lptbBasePrice: 2_599_000_000,
    registrationServiceFee: 6_000_000,
    physicalInsurance: { enabled: false, rate: 0.014 },
  },
  overrides: {},
};
