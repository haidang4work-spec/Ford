import { DEFAULT_FEE_LABELS } from "./labels";
import { buildSnapshot, type QuoteSnapshot } from "./snapshot";
import type { GiftLine, QuoteInput } from "./types";

/** Mẫu báo giá Mach-E do chủ dự án gửi; mọi con số phải khớp từng đồng. */
export const SAMPLE_MACH_E_INPUT: QuoteInput = {
  listPrice: 2_599_000_000,
  discount: 900_000_000,
  deposit: 50_000_000,
  fees: {
    category: {
      lptbMode: "fixed",
      lptbFixedRate: 0,
      lptbMultiplier: 1,
      lptbZeroNote: "Thuế trước bạ xe điện 0%",
      plateClass: "car",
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

const DEMO_ARGS = {
  title: "THƯ BÁO GIÁ",
  car: {
    modelId: "00000000-0000-4000-8000-000000000001",
    modelName: "Mustang Mach-E",
    variantId: "00000000-0000-4000-8000-000000000002",
    variantName: "Premium",
    colorId: null,
    colorName: null,
    imageUrl: null,
  },
  region: {
    id: "00000000-0000-4000-8000-000000000003",
    name: "TP. Hồ Chí Minh",
  },
  input: SAMPLE_MACH_E_INPUT,
  labels: DEFAULT_FEE_LABELS,
  consultant: {
    name: "Nguyễn Văn A",
    phone: "0900000000",
    zalo: "0900000000",
    title: "Tư vấn bán hàng",
  },
  dealer: {
    name: "Đại lý Ford Mẫu",
    address: "1 Đường Mẫu, TP. Hồ Chí Minh",
    hotline: "1800 0000",
    logoUrl: null,
  },
  footerNote: null,
  validityDays: 7,
  defaultGreeting: "QUÝ KHÁCH HÀNG",
  now: new Date("2026-12-21T03:00:00.000Z"),
};

export const SAMPLE_SNAPSHOT: QuoteSnapshot = buildSnapshot({
  ...DEMO_ARGS,
  number: "BG-2026-0123",
  customer: { name: "Anh Minh", phone: null },
  gifts: [
    { name: "Bao da tay lái chính hãng", kind: "accessory", value: null },
    { name: "Bao da hồ sơ", kind: "accessory", value: null },
    { name: "Thẻ cứu hộ miễn phí 24/7", kind: "accessory", value: null },
    { name: "Miễn phí 5 năm sạc pin", kind: "valued", value: 50_000_000 },
    {
      name: "Bộ sạc 3,5 kWh + bộ sạc 7 kWh",
      kind: "valued",
      value: 12_000_000,
    },
    {
      name: "Rèm che kính xe + Dán film 3M",
      kind: "valued",
      value: 16_000_000,
    },
  ],
});

export const LONG_SNAPSHOT: QuoteSnapshot = buildSnapshot({
  ...DEMO_ARGS,
  number: "BG-2026-0124",
  customer: {
    name: "Nguyễn Thị Phương Thảo Nguyên Hoàng Gia Bảo Anh Khôi Vĩ Đại.",
    phone: "0912345678",
  },
  car: {
    ...DEMO_ARGS.car,
    modelName: "Ranger Raptor",
    variantName: "Ranger Raptor 2.0L Bi-Turbo 4x4 AT",
    imageUrl: "https://invalid.example/khong-co-anh.jpg",
  },
  dealer: { ...DEMO_ARGS.dealer, logoUrl: null },
  footerNote:
    "Giá và chương trình khuyến mãi có thể thay đổi theo từng thời điểm.\nVui lòng liên hệ tư vấn viên để được xác nhận trước khi đặt cọc.\nHình ảnh xe chỉ mang tính chất minh họa, trang bị thực tế theo phiên bản.\nGiá chưa bao gồm các phụ kiện lắp thêm ngoài chương trình.",
  gifts: Array.from(
    { length: 10 },
    (_, i): GiftLine =>
      i % 2 === 0
        ? {
            name: `Phụ kiện chính hãng số ${i + 1} kèm lắp đặt miễn phí tại đại lý, bảo hành 12 tháng theo tiêu chuẩn nhà sản xuất`,
            kind: "accessory",
            value: null,
          }
        : {
            name: `Gói ưu đãi có trị giá số ${i + 1} áp dụng cho khách hàng đặt cọc trong tháng, không cộng dồn các chương trình khác`,
            kind: "valued",
            value: (i + 1) * 1_000_000,
          },
  ),
});
