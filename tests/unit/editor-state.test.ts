import { describe, expect, test } from 'vitest';
import {
  createEditorReducer,
  documentFields,
  initialEditorState,
  toGiftLines,
  toQuoteInput,
  toSnapshot,
  type EditorAction,
  type EditorCatalog,
  type EditorState,
} from '@/components/quote/editor-state';
import { computeQuote, validateGifts } from '@/lib/quote/calc';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import { buildSnapshot, type QuoteSnapshot } from '@/lib/quote/snapshot';
import type { CategoryFees } from '@/lib/quote/types';

const MACH_E = '00000000-0000-4000-8000-0000000000a1';
const MACH_E_SELECT = '00000000-0000-4000-8000-0000000000b1';
const MACH_E_PREMIUM = '00000000-0000-4000-8000-0000000000b2';
const RED = '00000000-0000-4000-8000-0000000000c1';
const WHITE = '00000000-0000-4000-8000-0000000000c2';
const RANGER = '00000000-0000-4000-8000-0000000000a2';
const RANGER_XLS = '00000000-0000-4000-8000-0000000000b3';
const RANGER_WILDTRAK = '00000000-0000-4000-8000-0000000000b4';
const EV = '00000000-0000-4000-8000-0000000000d1';
const PICKUP = '00000000-0000-4000-8000-0000000000d2';
const HCM = '00000000-0000-4000-8000-0000000000e1';
const HN = '00000000-0000-4000-8000-0000000000e2';
const G_WHEEL = '00000000-0000-4000-8000-0000000000f1';
const G_FOLDER = '00000000-0000-4000-8000-0000000000f2';
const G_CHARGE = '00000000-0000-4000-8000-0000000000f3';
const LEAD = '00000000-0000-4000-8000-000000000101';

const EV_FEES: CategoryFees = {
  lptbMode: 'fixed',
  lptbMultiplier: 1,
  lptbFixedRate: 0,
  lptbZeroNote: 'Thuế trước bạ xe điện 0%',
  plateClass: 'car',
  civilInsuranceFee: 530_700,
  inspectionFee: 90_000,
  roadFeeYear: 1_560_000,
};

const PICKUP_FEES: CategoryFees = {
  lptbMode: 'province',
  lptbMultiplier: 0.6,
  lptbFixedRate: 0,
  lptbZeroNote: null,
  plateClass: 'car',
  civilInsuranceFee: 530_700,
  inspectionFee: 90_000,
  roadFeeYear: 1_560_000,
};

const catalog: EditorCatalog = {
  models: [
    {
      id: MACH_E,
      name: 'Mustang Mach-E',
      categoryId: EV,
      heroImageUrl: 'https://cdn.example/mach-e.jpg',
      defaultGiftIds: [G_WHEEL, G_CHARGE],
      variants: [
        { id: MACH_E_SELECT, name: 'Select', listPrice: 1_899_000_000, lptbBasePrice: 1_899_000_000, defaultDiscount: 0 },
        { id: MACH_E_PREMIUM, name: 'Premium', listPrice: 2_599_000_000, lptbBasePrice: 2_599_000_000, defaultDiscount: 900_000_000 },
      ],
      colors: [
        { id: RED, name: 'Đỏ', imageUrl: 'https://cdn.example/mach-e-do.jpg' },
        { id: WHITE, name: 'Trắng', imageUrl: null },
      ],
    },
    {
      id: RANGER,
      name: 'Ranger',
      categoryId: PICKUP,
      heroImageUrl: null,
      defaultGiftIds: [G_WHEEL, G_FOLDER],
      variants: [
        { id: RANGER_XLS, name: 'XLS', listPrice: 700_000_000, lptbBasePrice: 700_000_000, defaultDiscount: 0 },
        { id: RANGER_WILDTRAK, name: 'Wildtrak', listPrice: 1_000_000_000, lptbBasePrice: 1_000_000_000, defaultDiscount: 20_000_000 },
      ],
      colors: [],
    },
  ],
  categories: { [EV]: EV_FEES, [PICKUP]: PICKUP_FEES },
  regions: [
    { id: HCM, name: 'TP. Hồ Chí Minh', lptbRate: 0.1, plateFeeCar: 14_000_000, plateFeeOther: 500_000 },
    { id: HN, name: 'Hà Nội', lptbRate: 0.12, plateFeeCar: 20_000_000, plateFeeOther: 500_000 },
  ],
  gifts: [
    { id: G_WHEEL, name: 'Bao da tay lái', kind: 'accessory', defaultValue: null },
    { id: G_FOLDER, name: 'Bao da hồ sơ', kind: 'accessory', defaultValue: null },
    { id: G_CHARGE, name: 'Miễn phí 5 năm sạc pin', kind: 'valued', defaultValue: 50_000_000 },
  ],
  settings: {
    labels: DEFAULT_FEE_LABELS,
    registrationServiceFee: 6_000_000,
    physicalInsuranceRate: 0.014,
    validityDays: 7,
    defaultGreeting: 'QUÝ KHÁCH HÀNG',
    title: 'THƯ BÁO GIÁ',
    footerNote: 'Giá có thể thay đổi',
    dealer: { name: 'Đại lý Ford Mẫu', address: '1 Đường Mẫu', hotline: '1800 0000', logoUrl: null },
  },
};

const consultant: QuoteSnapshot['consultant'] = {
  name: 'Nguyễn Văn A',
  phone: '0900000000',
  zalo: '0900000000',
  title: 'Tư vấn bán hàng',
};

const NOW = new Date('2026-12-21T03:00:00.000Z');
const reduce = createEditorReducer(catalog);
const run = (s: EditorState, ...actions: EditorAction[]) => actions.reduce(reduce, s);
const blank = () => initialEditorState(catalog, {});
const totals = (s: EditorState) => computeQuote(toQuoteInput(s)!, DEFAULT_FEE_LABELS).totals;
const lines = (s: EditorState) => computeQuote(toQuoteInput(s)!, DEFAULT_FEE_LABELS).lines;
const line = (s: EditorState, key: string) => lines(s).find((l) => l.key === key)!;
const checkedGifts = (s: EditorState) => s.gifts.filter((g) => g.checked).map((g) => g.name);

/** Cài đặt đã đổi sau khi lưu báo giá cũ; người sửa là tư vấn viên khác. */
const changed: EditorCatalog = {
  ...catalog,
  settings: {
    ...catalog.settings,
    title: 'BÁO GIÁ XE',
    labels: { ...DEFAULT_FEE_LABELS, plate: { label: 'Biển số xe', document: 'Cấp biển' } },
    validityDays: 3,
    defaultGreeting: 'ANH/CHỊ',
    footerNote: 'Ghi chú mới',
    dealer: { ...catalog.settings.dealer, hotline: '1900 9999' },
  },
};
const editor: QuoteSnapshot['consultant'] = { name: 'Lê Văn C', phone: '0933000222', zalo: null, title: null };
const reduceChanged = createEditorReducer(changed);
const runChanged = (s: EditorState, ...actions: EditorAction[]) => actions.reduce(reduceChanged, s);

/** Mẫu Mach-E của chủ dự án: Premium, HCM (biển 14tr), cọc 50tr. */
function machE(): EditorState {
  return run(
    blank(),
    { type: 'selectModel', modelId: MACH_E },
    { type: 'selectVariant', variantId: MACH_E_PREMIUM },
    { type: 'selectRegion', regionId: HCM },
    { type: 'setMoney', field: 'deposit', value: 50_000_000 },
  );
}

/** Bản chụp của một báo giá cũ: giá và phí khác danh mục hiện tại. */
function oldSnapshot(car: Partial<QuoteSnapshot['car']> = {}): QuoteSnapshot {
  return buildSnapshot({
    title: 'THƯ BÁO GIÁ',
    customer: { name: 'Anh Minh', phone: '0912345678' },
    car: {
      modelId: MACH_E,
      modelName: 'Mustang Mach-E',
      variantId: MACH_E_PREMIUM,
      variantName: 'Premium',
      colorId: RED,
      colorName: 'Đỏ',
      imageUrl: 'https://cdn.example/mach-e-do.jpg',
      ...car,
    },
    region: { id: HCM, name: 'TP. Hồ Chí Minh' },
    input: {
      listPrice: 2_499_000_000,
      discount: 800_000_000,
      deposit: 30_000_000,
      fees: {
        category: { ...EV_FEES, civilInsuranceFee: 480_700 },
        region: { lptbRate: 0.1, plateFeeCar: 11_000_000, plateFeeOther: 500_000 },
        lptbBasePrice: 2_499_000_000,
        registrationServiceFee: 5_000_000,
        physicalInsurance: { enabled: true, rate: 0.012 },
      },
      overrides: { inspection: 100_000 },
    },
    labels: DEFAULT_FEE_LABELS,
    gifts: [
      { name: 'Miễn phí 5 năm sạc pin', kind: 'valued', value: 40_000_000 },
      { name: 'Phim cách nhiệt', kind: 'accessory', value: null },
    ],
    consultant,
    dealer: catalog.settings.dealer,
    footerNote: null,
    now: new Date('2026-11-02T02:00:00.000Z'),
    validityDays: 7,
    defaultGreeting: 'QUÝ KHÁCH HÀNG',
    number: 'BG-2026-0042',
  });
}

describe('editor-state', () => {
  test('chọn phiên bản: điền giá, giảm giá, fees từ nhóm phí của dòng xe', () => {
    const s = machE();
    expect(s.listPrice).toBe(2_599_000_000);
    expect(s.discount).toBe(900_000_000);
    expect(s.car).toMatchObject({ modelId: MACH_E, modelName: 'Mustang Mach-E', variantId: MACH_E_PREMIUM, variantName: 'Premium' });
    expect(s.fees?.category).toEqual(EV_FEES);
    expect(s.fees?.lptbBasePrice).toBe(2_599_000_000);
    expect(s.fees?.registrationServiceFee).toBe(6_000_000);
    expect(s.fees?.physicalInsurance).toEqual({ enabled: false, rate: 0.014 });
    expect(totals(s)).toMatchObject({ feesTotal: 22_180_700, onRoad: 1_721_180_700, remaining: 1_671_180_700 });

    const other = run(s, { type: 'selectVariant', variantId: MACH_E_SELECT });
    expect(other.listPrice).toBe(1_899_000_000);
    expect(other.discount).toBe(0);
    expect(other.fees?.lptbBasePrice).toBe(1_899_000_000);
    expect(other.deposit).toBe(50_000_000);
  });

  test('chọn dòng xe: tick sẵn quà mặc định của dòng đó', () => {
    const s = run(blank(), { type: 'selectModel', modelId: MACH_E });
    expect(s.car?.variantId).toBe(MACH_E_SELECT);
    expect(s.listPrice).toBe(1_899_000_000);
    expect(checkedGifts(s)).toEqual(['Bao da tay lái', 'Miễn phí 5 năm sạc pin']);
    expect(s.gifts.find((g) => g.giftId === G_CHARGE)?.value).toBe(50_000_000);

    const custom = run(s, { type: 'addCustomGift', name: 'Dán phim', kind: 'accessory', value: null });
    const ranger = run(custom, { type: 'selectModel', modelId: RANGER });
    expect(checkedGifts(ranger)).toEqual(['Bao da tay lái', 'Bao da hồ sơ', 'Dán phim']);
  });

  test('chọn màu có ảnh: car.imageUrl = ảnh màu; màu không ảnh: = heroImageUrl', () => {
    const s = run(blank(), { type: 'selectModel', modelId: MACH_E });
    expect(s.car?.imageUrl).toBe('https://cdn.example/mach-e.jpg');
    const red = run(s, { type: 'selectColor', colorId: RED });
    expect(red.car).toMatchObject({ colorId: RED, colorName: 'Đỏ', imageUrl: 'https://cdn.example/mach-e-do.jpg' });
    const white = run(red, { type: 'selectColor', colorId: WHITE });
    expect(white.car).toMatchObject({ colorId: WHITE, colorName: 'Trắng', imageUrl: 'https://cdn.example/mach-e.jpg' });
    const none = run(red, { type: 'selectColor', colorId: null });
    expect(none.car).toMatchObject({ colorId: null, colorName: null, imageUrl: 'https://cdn.example/mach-e.jpg' });
    // Đổi phiên bản giữ màu đã chọn.
    expect(run(red, { type: 'selectVariant', variantId: MACH_E_PREMIUM }).car?.colorId).toBe(RED);
  });

  test('đổi nơi đăng ký: dòng phí tự tính đổi theo, dòng sửa tay giữ nguyên', () => {
    const s = run(
      blank(),
      { type: 'selectModel', modelId: RANGER },
      { type: 'selectRegion', regionId: HCM },
      { type: 'overrideFee', key: 'plate', value: 1_000_000 },
    );
    // Bán tải: 10% × 0,6 = 6% của 700 triệu.
    expect(line(s, 'registration_tax').amount).toBe(42_000_000);
    expect(line(s, 'plate')).toMatchObject({ amount: 1_000_000, autoAmount: 14_000_000, overridden: true });

    const hn = run(s, { type: 'selectRegion', regionId: HN });
    expect(hn.region).toEqual({ id: HN, name: 'Hà Nội' });
    expect(line(hn, 'registration_tax').amount).toBe(50_400_000);
    expect(line(hn, 'plate')).toMatchObject({ amount: 1_000_000, autoAmount: 20_000_000, overridden: true });

    const reset = run(hn, { type: 'resetFee', key: 'plate' });
    expect(line(reset, 'plate')).toMatchObject({ amount: 20_000_000, overridden: false });
  });

  test('chưa chọn nơi đăng ký thì toQuoteInput trả về null', () => {
    const s = run(blank(), { type: 'selectModel', modelId: MACH_E });
    expect(s.region).toBeNull();
    expect(toQuoteInput(s)).toBeNull();
    expect(toSnapshot(s, catalog, consultant, NOW)).toBeNull();
    expect(toQuoteInput(blank())).toBeNull();
    expect(toQuoteInput(run(blank(), { type: 'selectRegion', regionId: HCM }))).toBeNull();
    expect(toQuoteInput(run(s, { type: 'selectRegion', regionId: HCM }))).not.toBeNull();
  });

  test('mở báo giá cũ: fees lấy từ bản chụp, refreshPrices mới lấy giá hiện tại và giữ giảm giá/cọc/sửa tay', () => {
    const snap = oldSnapshot();
    const s = initialEditorState(catalog, { from: { snapshot: snap, mode: 'edit', leadId: LEAD } });
    expect(s.dirty).toBe(false);
    expect(s.customer).toEqual({ leadId: LEAD, name: 'Anh Minh', phone: '0912345678' });
    expect(s.car).toEqual(snap.car);
    expect(s.region).toEqual(snap.region);
    expect(s.listPrice).toBe(2_499_000_000);
    expect(s.fees).toEqual(snap.input.fees);
    expect(s.overrides).toEqual({ inspection: 100_000 });
    expect(toQuoteInput(s)).toEqual(snap.input);
    // Quà của bản chụp giữ thứ tự và trị giá; quà danh mục chưa có thì thêm vào, chưa tick.
    expect(s.gifts.map((g) => [g.name, g.giftId, g.checked, g.value])).toEqual([
      ['Miễn phí 5 năm sạc pin', G_CHARGE, true, 40_000_000],
      ['Phim cách nhiệt', null, true, null],
      ['Bao da tay lái', G_WHEEL, false, null],
      ['Bao da hồ sơ', G_FOLDER, false, null],
    ]);

    const fresh = run(s, { type: 'refreshPrices' });
    expect(fresh.listPrice).toBe(2_599_000_000);
    expect(fresh.fees).toEqual({
      category: EV_FEES,
      region: { lptbRate: 0.1, plateFeeCar: 14_000_000, plateFeeOther: 500_000 },
      lptbBasePrice: 2_599_000_000,
      registrationServiceFee: 6_000_000,
      physicalInsurance: { enabled: true, rate: 0.012 },
    });
    expect(fresh.discount).toBe(800_000_000);
    expect(fresh.deposit).toBe(30_000_000);
    expect(fresh.overrides).toEqual({ inspection: 100_000 });
    expect(fresh.car).toEqual(snap.car);
    expect(fresh.refreshUnavailable).toBe(false);
    expect(fresh.dirty).toBe(true);
  });

  test('nhân bản: xóa khách và số báo giá, giữ xe/giá/quà', () => {
    const snap = oldSnapshot();
    const s = initialEditorState(catalog, { from: { snapshot: snap, mode: 'duplicate', leadId: LEAD } });
    expect(s.customer).toEqual({ leadId: null, name: '', phone: '' });
    expect(s.car).toEqual(snap.car);
    expect(s.region).toEqual(snap.region);
    expect(toQuoteInput(s)).toEqual(snap.input);
    expect(checkedGifts(s)).toEqual(['Miễn phí 5 năm sạc pin', 'Phim cách nhiệt']);

    const copy = toSnapshot(s, catalog, consultant, NOW)!;
    expect(copy.number).toBeNull();
    expect(copy.createdAt).toBe(NOW.toISOString());
    expect(copy.customer).toEqual({ name: null, phone: null });
    expect(copy.greeting).toBe('QUÝ KHÁCH HÀNG');
    expect(copy.totals).toEqual(snap.totals);
    expect(copy.gifts).toEqual(snap.gifts);
  });

  test('toSnapshot khi sửa giữ number và createdAt cũ', () => {
    const snap = oldSnapshot();
    const s = run(initialEditorState(catalog, { from: { snapshot: snap, mode: 'edit', leadId: null } }), {
      type: 'setMoney',
      field: 'deposit',
      value: 60_000_000,
    });
    const next = toSnapshot(s, catalog, consultant, NOW, snap)!;
    expect(next.number).toBe('BG-2026-0042');
    expect(next.createdAt).toBe('2026-11-02T02:00:00.000Z');
    expect(next.validUntil).toBe('2026-11-09T02:00:00.000Z');
    expect(next.totals.deposit).toBe(60_000_000);
    expect(next.greeting).toBe('ANH MINH');

    const created = toSnapshot(machE(), catalog, consultant, NOW)!;
    expect(created.number).toBeNull();
    expect(created.createdAt).toBe('2026-12-21T03:00:00.000Z');
    expect(created.validUntil).toBe('2026-12-28T03:00:00.000Z');
    expect(created).toMatchObject({
      title: 'THƯ BÁO GIÁ',
      footerNote: 'Giá có thể thay đổi',
      dealer: catalog.settings.dealer,
      consultant,
      region: { id: HCM, name: 'TP. Hồ Chí Minh' },
    });
    expect(created.totals.onRoad).toBe(1_721_180_700);
    expect(created.gifts).toEqual([
      { name: 'Bao da tay lái', kind: 'accessory', value: null },
      { name: 'Miễn phí 5 năm sạc pin', kind: 'valued', value: 50_000_000 },
    ]);
  });

  test('sửa báo giá: giữ tư vấn viên, tiêu đề, nhãn phí, đại lý, ghi chú, hạn hiệu lực đã lưu dù Cài đặt đã đổi', () => {
    const snap: QuoteSnapshot = { ...oldSnapshot(), footerNote: 'Ghi chú cũ' };
    const stored = structuredClone(snap);
    const s = initialEditorState(changed, { from: { snapshot: snap, mode: 'edit', leadId: null } });
    const kept = {
      number: 'BG-2026-0042',
      createdAt: snap.createdAt,
      validUntil: snap.validUntil,
      title: 'THƯ BÁO GIÁ',
      labels: DEFAULT_FEE_LABELS,
      dealer: catalog.settings.dealer,
      footerNote: 'Ghi chú cũ',
      consultant,
    };

    const deposit = toSnapshot(runChanged(s, { type: 'setMoney', field: 'deposit', value: 60_000_000 }), changed, editor, NOW, snap)!;
    expect(deposit).toMatchObject({ ...kept, greeting: 'ANH MINH' });
    expect(deposit.validUntil).toBe('2026-11-09T02:00:00.000Z');
    expect(deposit.lines.find((l) => l.key === 'plate')?.label).toBe(DEFAULT_FEE_LABELS.plate.label);
    expect(deposit.totals.deposit).toBe(60_000_000);

    // "Lấy giá hiện tại" chỉ đổi giá và phí, phần còn lại của bản báo giá giữ nguyên.
    const fresh = toSnapshot(runChanged(s, { type: 'refreshPrices' }), changed, editor, NOW, snap)!;
    expect(fresh).toMatchObject(kept);
    expect(fresh.input.listPrice).toBe(2_599_000_000);
    expect(fresh.input.fees.registrationServiceFee).toBe(6_000_000);

    expect(documentFields(changed, snap)).toEqual({
      title: 'THƯ BÁO GIÁ',
      labels: DEFAULT_FEE_LABELS,
      dealer: catalog.settings.dealer,
      footerNote: 'Ghi chú cũ',
      defaultGreeting: 'ANH/CHỊ',
    });
    // Không dùng chung object với bản đã lưu.
    deposit.labels.plate.label = 'x';
    deposit.dealer.name = 'x';
    deposit.consultant.name = 'x';
    expect(snap).toEqual(stored);
  });

  test('sửa báo giá chưa có tên khách: lời chào mặc định của bản đã lưu; gõ tên thì chào theo tên', () => {
    const snap: QuoteSnapshot = { ...oldSnapshot(), customer: { name: null, phone: null }, greeting: 'QUÝ KHÁCH HÀNG' };
    const s = initialEditorState(changed, { from: { snapshot: snap, mode: 'edit', leadId: null } });
    expect(documentFields(changed, snap).defaultGreeting).toBe('QUÝ KHÁCH HÀNG');
    expect(toSnapshot(s, changed, editor, NOW, snap)?.greeting).toBe('QUÝ KHÁCH HÀNG');
    const named = runChanged(s, { type: 'setCustomer', leadId: null, name: 'Chị Lan', phone: '' });
    expect(toSnapshot(named, changed, editor, NOW, snap)?.greeting).toBe('CHỊ LAN');
  });

  test('nhân bản và tạo mới: theo Cài đặt hiện tại và người đang tạo', () => {
    const snap = oldSnapshot();
    const dup = initialEditorState(changed, { from: { snapshot: snap, mode: 'duplicate', leadId: null } });
    const fresh = run(initialEditorState(changed, {}), { type: 'selectModel', modelId: RANGER }, { type: 'selectRegion', regionId: HN });
    for (const s of [dup, fresh]) {
      expect(toSnapshot(s, changed, editor, NOW)).toMatchObject({
        number: null,
        createdAt: NOW.toISOString(),
        validUntil: '2026-12-24T03:00:00.000Z',
        title: 'BÁO GIÁ XE',
        labels: changed.settings.labels,
        dealer: changed.settings.dealer,
        footerNote: 'Ghi chú mới',
        consultant: editor,
        greeting: 'ANH/CHỊ',
      });
    }
    expect(documentFields(changed)).toEqual({
      title: 'BÁO GIÁ XE',
      labels: changed.settings.labels,
      dealer: changed.settings.dealer,
      footerNote: 'Ghi chú mới',
      defaultGreeting: 'ANH/CHỊ',
    });
  });

  test('quà có trị giá để trống trị giá: lỗi để khóa nút Lưu; bỏ tick thì hết lỗi', () => {
    const charge = machE().gifts.find((g) => g.giftId === G_CHARGE)!.key;
    const empty = run(machE(), { type: 'setGiftValue', key: charge, value: null });
    expect(toGiftLines(empty)).toContainEqual({ name: 'Miễn phí 5 năm sạc pin', kind: 'valued', value: null });
    expect(validateGifts(toGiftLines(empty))).toEqual(['Nhập trị giá cho quà Miễn phí 5 năm sạc pin']);
    expect(validateGifts(toGiftLines(run(empty, { type: 'toggleGift', key: charge })))).toEqual([]);
    expect(validateGifts(toGiftLines(machE()))).toEqual([]);
  });

  test('mọi action trừ markSaved đặt dirty=true', () => {
    const ready = { ...machE(), dirty: false };
    const valued = ready.gifts.find((g) => g.giftId === G_CHARGE)!.key;
    const withCustom = { ...run(ready, { type: 'addCustomGift', name: 'Dán phim', kind: 'accessory', value: null }), dirty: false };
    const customKey = withCustom.gifts.find((g) => g.giftId === null)!.key;
    const actions: [EditorState, EditorAction][] = [
      [ready, { type: 'setCustomer', leadId: LEAD, name: 'Chị Lan', phone: '0987654321' }],
      [ready, { type: 'selectModel', modelId: RANGER }],
      [ready, { type: 'selectVariant', variantId: MACH_E_SELECT }],
      [ready, { type: 'selectColor', colorId: RED }],
      [ready, { type: 'selectRegion', regionId: HN }],
      [ready, { type: 'setMoney', field: 'listPrice', value: 2_500_000_000 }],
      [ready, { type: 'setMoney', field: 'discount', value: 1 }],
      [ready, { type: 'setMoney', field: 'deposit', value: 0 }],
      [ready, { type: 'overrideFee', key: 'service', value: 5_000_000 }],
      [ready, { type: 'resetFee', key: 'service' }],
      [ready, { type: 'setPhysicalInsurance', enabled: true, rate: 0.015 }],
      [ready, { type: 'toggleGift', key: valued }],
      [ready, { type: 'setGiftValue', key: valued, value: 45_000_000 }],
      [ready, { type: 'addCustomGift', name: 'Thảm sàn', kind: 'valued', value: 2_000_000 }],
      [withCustom, { type: 'removeGift', key: customKey }],
      [ready, { type: 'refreshPrices' }],
    ];
    const covered = new Set(actions.map(([, a]) => a.type));
    expect(covered.size).toBe(14); // mọi loại action trừ markSaved
    for (const [s, a] of actions) {
      expect(reduce(s, a).dirty, a.type).toBe(true);
    }
    expect(reduce({ ...ready, dirty: true }, { type: 'markSaved' }).dirty).toBe(false);
    expect(blank().dirty).toBe(false);
  });

  test('xe không còn trong danh mục: giữ xe và giá cũ, refreshPrices chỉ bật cờ, chọn dòng xe thì thay xe', () => {
    for (const car of [
      { modelId: '00000000-0000-4000-8000-0000000009a1', modelName: 'Focus', variantId: '00000000-0000-4000-8000-0000000009b1', variantName: 'Trend' },
      { variantId: '00000000-0000-4000-8000-0000000009b2', variantName: 'GT' },
    ]) {
      const snap = oldSnapshot(car);
      for (const mode of ['edit', 'duplicate'] as const) {
        const s = initialEditorState(catalog, { from: { snapshot: snap, mode, leadId: null } });
        expect(s.car).toEqual(snap.car);
        expect(s.refreshUnavailable).toBe(false);
        expect(toQuoteInput(s)).toEqual(snap.input);

        const refreshed = run(s, { type: 'refreshPrices' });
        expect(refreshed).toEqual({ ...s, refreshUnavailable: true });

        const replaced = run(refreshed, { type: 'selectModel', modelId: RANGER });
        expect(replaced.car).toMatchObject({ modelId: RANGER, variantId: RANGER_XLS, colorId: null });
        expect(replaced.listPrice).toBe(700_000_000);
        expect(replaced.fees?.category).toEqual(PICKUP_FEES);
        expect(replaced.refreshUnavailable).toBe(false);
      }
    }
  });

  test('toQuoteInput bỏ override undefined và override BH vật chất khi tắt', () => {
    const s: EditorState = {
      ...machE(),
      overrides: { plate: 1_000_000, road: undefined, physical_insurance: 9_000_000 },
    };
    expect(toQuoteInput(s)?.overrides).toEqual({ plate: 1_000_000 });
    expect(Object.keys(toQuoteInput(s)!.overrides)).toEqual(['plate']);

    const on = run(s, { type: 'setPhysicalInsurance', enabled: true });
    expect(on.fees?.physicalInsurance).toEqual({ enabled: true, rate: 0.014 });
    expect(toQuoteInput(on)?.overrides).toEqual({ plate: 1_000_000, physical_insurance: 9_000_000 });

    const auto = run(on, { type: 'resetFee', key: 'physical_insurance' });
    // 1,4% của giá ưu đãi 1.699.000.000.
    expect(line(auto, 'physical_insurance')).toMatchObject({ amount: 23_786_000, overridden: false });
  });

  test('toQuoteInput không dùng chung object với state', () => {
    const s = machE();
    const input = toQuoteInput(s)!;
    input.fees.region.plateFeeCar = 1;
    input.overrides.plate = 1;
    expect(s.fees?.region.plateFeeCar).toBe(14_000_000);
    expect(s.overrides).toEqual({});
  });

  test('điền sẵn từ khách: khách, xe, phiên bản và nơi đăng ký của khách; không có thì nơi đăng ký gần nhất', () => {
    const s = initialEditorState(catalog, {
      prefill: { leadId: LEAD, name: 'Chị Lan', phone: '0987654321', modelId: RANGER, variantId: RANGER_WILDTRAK, regionId: HN },
      defaultRegionId: HCM,
    });
    expect(s.dirty).toBe(false);
    expect(s.customer).toEqual({ leadId: LEAD, name: 'Chị Lan', phone: '0987654321' });
    expect(s.car).toMatchObject({ modelId: RANGER, variantId: RANGER_WILDTRAK });
    expect(s.discount).toBe(20_000_000);
    expect(s.region?.id).toBe(HN);
    expect(checkedGifts(s)).toEqual(['Bao da tay lái', 'Bao da hồ sơ']);

    const noCar = initialEditorState(catalog, {
      prefill: { leadId: LEAD, name: 'Chị Lan', phone: '0987654321', modelId: null, variantId: null, regionId: null },
      defaultRegionId: HCM,
    });
    expect(noCar.car).toBeNull();
    expect(noCar.region?.id).toBe(HCM);

    const unknown = initialEditorState(catalog, { defaultRegionId: '00000000-0000-4000-8000-000000000999' });
    expect(unknown.region).toBeNull();
    expect(initialEditorState(catalog, { defaultRegionId: HN }).region).toEqual({ id: HN, name: 'Hà Nội' });
  });

  test('khách: chọn từ danh sách hoặc gõ tự do; quà tự thêm có khóa riêng và xóa được', () => {
    const picked = run(blank(), { type: 'setCustomer', leadId: LEAD, name: 'Chị Lan', phone: '0987654321' });
    expect(picked.customer).toEqual({ leadId: LEAD, name: 'Chị Lan', phone: '0987654321' });

    const s = run(
      machE(),
      { type: 'addCustomGift', name: 'Thảm sàn', kind: 'valued', value: 2_000_000 },
      { type: 'addCustomGift', name: 'Dán phim', kind: 'accessory', value: 5 },
    );
    const custom = s.gifts.filter((g) => g.giftId === null);
    expect(custom.map((g) => [g.name, g.kind, g.value, g.checked])).toEqual([
      ['Thảm sàn', 'valued', 2_000_000, true],
      ['Dán phim', 'accessory', null, true],
    ]);
    expect(new Set(s.gifts.map((g) => g.key)).size).toBe(s.gifts.length);

    const removed = run(s, { type: 'removeGift', key: custom[0].key });
    const again = run(removed, { type: 'addCustomGift', name: 'Ốp bậc', kind: 'accessory', value: null });
    expect(new Set(again.gifts.map((g) => g.key)).size).toBe(again.gifts.length);
    expect(toSnapshot(again, catalog, consultant, NOW)?.gifts.map((g) => g.name)).toEqual([
      'Bao da tay lái',
      'Miễn phí 5 năm sạc pin',
      'Dán phim',
      'Ốp bậc',
    ]);
  });
});
