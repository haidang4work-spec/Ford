import { describe, expect, test } from "vitest";
import { quoteFileName } from "@/lib/quote/filename";
import { LONG_SNAPSHOT, SAMPLE_SNAPSHOT } from "@/lib/quote/fixtures";
import { quoteSnapshotSchema } from "@/lib/quote/schema";
import {
  buildSnapshot,
  recomputeSnapshot,
  type BuildSnapshotArgs,
} from "@/lib/quote/snapshot";

const {
  customer,
  car,
  region,
  input,
  labels,
  gifts,
  consultant,
  dealer,
  footerNote,
  title,
} = SAMPLE_SNAPSHOT;
const args: BuildSnapshotArgs = {
  customer,
  car,
  region,
  input,
  labels,
  gifts,
  consultant,
  dealer,
  footerNote,
  title,
  now: new Date("2026-12-21T03:00:00Z"),
  validityDays: 7,
  defaultGreeting: "QUÝ KHÁCH HÀNG",
};

describe("snapshot", () => {
  test("buildSnapshot", () => {
    const s = buildSnapshot({
      ...args,
      customer: { name: "anh Minh", phone: null },
    });
    expect(s.greeting).toBe("ANH MINH");
    expect(s.validUntil).toBe("2026-12-28T03:00:00.000Z");
    expect(s.totals.onRoad).toBe(1721180700);
    expect(
      buildSnapshot({ ...args, customer: { name: null, phone: null } })
        .greeting,
    ).toBe("QUÝ KHÁCH HÀNG");
    expect(
      buildSnapshot({ ...args, createdAt: "2026-12-01T00:00:00.000Z" })
        .validUntil,
    ).toBe("2026-12-08T00:00:00.000Z");
  });

  test("recomputeSnapshot sửa lại tổng do client gửi sai", () => {
    const tampered = {
      ...SAMPLE_SNAPSHOT,
      totals: { ...SAMPLE_SNAPSHOT.totals, onRoad: 1 },
    };
    expect(recomputeSnapshot(tampered).totals.onRoad).toBe(1721180700);
  });

  test("schema", () => {
    expect(quoteSnapshotSchema.safeParse(SAMPLE_SNAPSHOT).success).toBe(true);
    expect(quoteSnapshotSchema.safeParse(LONG_SNAPSHOT).success).toBe(true);
    expect(
      quoteSnapshotSchema.safeParse({ ...SAMPLE_SNAPSHOT, version: 2 }).success,
    ).toBe(false);
    const bad = structuredClone(SAMPLE_SNAPSHOT);
    bad.input.fees.registrationServiceFee = 1.5;
    expect(quoteSnapshotSchema.safeParse(bad).success).toBe(false);
    const neg = structuredClone(SAMPLE_SNAPSHOT);
    neg.input.fees.category.roadFeeYear = -1;
    expect(quoteSnapshotSchema.safeParse(neg).success).toBe(false);
    const rate = structuredClone(SAMPLE_SNAPSHOT);
    rate.input.fees.region.lptbRate = 1.2;
    expect(quoteSnapshotSchema.safeParse(rate).success).toBe(false);
    expect(
      quoteSnapshotSchema.safeParse({
        ...SAMPLE_SNAPSHOT,
        input: { ...SAMPLE_SNAPSHOT.input, overrides: { bogus: 1 } },
      }).success,
    ).toBe(false);
  });

  test("quoteFileName", () => {
    expect(quoteFileName(SAMPLE_SNAPSHOT, "png")).toBe(
      "BaoGia_BG-2026-0123_Mustang-Mach-E_Anh-Minh.png",
    );
    expect(
      quoteFileName(
        {
          ...SAMPLE_SNAPSHOT,
          number: null,
          customer: { name: null, phone: null },
        },
        "pdf",
      ),
    ).toBe("BaoGia_Mustang-Mach-E.pdf");
    expect(
      quoteFileName(
        {
          ...SAMPLE_SNAPSHOT,
          customer: { name: "Đặng Thị/Hồng*", phone: null },
        },
        "xlsx",
      ),
    ).toBe("BaoGia_BG-2026-0123_Mustang-Mach-E_Dang-ThiHong.xlsx");
  });

  test("fixtures", () => {
    expect(SAMPLE_SNAPSHOT.gifts).toHaveLength(6);
    expect(LONG_SNAPSHOT.gifts).toHaveLength(10);
    expect(LONG_SNAPSHOT.customer.name).toHaveLength(60);
  });
});
