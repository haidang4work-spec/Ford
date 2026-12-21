import { z } from "zod";
import type { QuoteSnapshot } from "./snapshot";
import { FEE_KEYS } from "./types";

const money = z.number().int().nonnegative();
const rate = z.number().min(0).max(1);
const nullableStr = z.string().nullable();
const feeKey = z.enum(FEE_KEYS);

const feeLabel = z.object({ label: z.string(), document: z.string() });
const labelsShape = Object.fromEntries(
  FEE_KEYS.map((k) => [k, feeLabel]),
) as Record<(typeof FEE_KEYS)[number], typeof feeLabel>;

const categoryFees = z.object({
  lptbMode: z.enum(["province", "fixed"]),
  lptbMultiplier: z.number().nonnegative(),
  lptbFixedRate: rate,
  lptbZeroNote: nullableStr,
  plateClass: z.enum(["car", "other"]),
  civilInsuranceFee: money,
  inspectionFee: money,
  roadFeeYear: money,
});

const quoteInput = z.object({
  listPrice: money,
  discount: money,
  deposit: money,
  fees: z.object({
    category: categoryFees,
    region: z.object({
      lptbRate: rate,
      plateFeeCar: money,
      plateFeeOther: money,
    }),
    lptbBasePrice: money,
    registrationServiceFee: money,
    physicalInsurance: z.object({ enabled: z.boolean(), rate }),
  }),
  overrides: z.partialRecord(feeKey, money),
});

export const quoteSnapshotSchema: z.ZodType<QuoteSnapshot> = z.object({
  version: z.literal(1),
  number: nullableStr,
  createdAt: z.string(),
  validUntil: z.string(),
  title: z.string(),
  greeting: z.string(),
  customer: z.object({ name: nullableStr, phone: nullableStr }),
  car: z.object({
    modelId: z.string(),
    modelName: z.string(),
    variantId: z.string(),
    variantName: z.string(),
    colorId: nullableStr,
    colorName: nullableStr,
    imageUrl: nullableStr,
  }),
  region: z.object({ id: z.string(), name: z.string() }),
  input: quoteInput,
  labels: z.object(labelsShape),
  lines: z.array(
    z.object({
      key: feeKey,
      label: z.string(),
      document: z.string(),
      amount: money.nullable(),
      autoAmount: money.nullable(),
      overridden: z.boolean(),
    }),
  ),
  totals: z.object({
    listPrice: money,
    discount: money,
    specialPrice: money,
    feesTotal: money,
    onRoad: money,
    deposit: money,
    remaining: money,
  }),
  gifts: z.array(
    z.object({
      name: z.string(),
      kind: z.enum(["accessory", "valued"]),
      value: money.nullable(),
    }),
  ),
  consultant: z.object({
    name: z.string(),
    phone: nullableStr,
    zalo: nullableStr,
    title: nullableStr,
  }),
  dealer: z.object({
    name: z.string(),
    address: nullableStr,
    hotline: nullableStr,
    logoUrl: nullableStr,
  }),
  footerNote: nullableStr,
});
