import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import type { StaffProfile } from '@/lib/auth';
import { validateGifts, validateQuoteInput } from '@/lib/quote/calc';
import { quoteSnapshotSchema } from '@/lib/quote/schema';
import { quoteValidUntil, recomputeSnapshot, type QuoteSnapshot } from '@/lib/quote/snapshot';

export const INVALID_QUOTE = 'Dữ liệu báo giá không hợp lệ';
export const QUOTE_NOT_FOUND = 'Không tìm thấy báo giá hoặc bạn không có quyền sửa';
export const GENERIC_SAVE_ERROR = 'Không lưu được báo giá. Vui lòng thử lại.';

const savePayloadSchema = z.object({
  id: z.guid().nullable(),
  leadId: z.guid().nullable(),
  regionId: z.string(),
  snapshot: quoteSnapshotSchema,
});

export interface ParsedQuoteSave {
  id: string | null;
  leadId: string | null;
  snapshot: QuoteSnapshot;
}

/** Bước 1: dữ liệu lưu báo giá từ client đúng dạng, và nơi đăng ký khớp bản chụp. */
export function parseQuoteSave(p: unknown): ActionResult<ParsedQuoteSave> {
  const parsed = savePayloadSchema.safeParse(p);
  if (!parsed.success) return { ok: false, error: INVALID_QUOTE };
  const { id, leadId, regionId, snapshot } = parsed.data;
  if (regionId !== snapshot.region.id) return { ok: false, error: INVALID_QUOTE };
  return { ok: true, data: { id, leadId, snapshot } };
}

/**
 * Báo giá mới: ngày lập theo giờ máy chủ (không theo đồng hồ điện thoại), hạn hiệu lực tính lại
 * theo cùng quy tắc của buildSnapshot. Trả object mới, không sửa đầu vào.
 */
export function restampNew(snapshot: QuoteSnapshot, now: Date, validityDays: number): QuoteSnapshot {
  const createdAt = now.toISOString();
  return { ...snapshot, createdAt, validUntil: quoteValidUntil(createdAt, validityDays) };
}

/** Báo giá mới: tư vấn viên là hồ sơ của người đang lưu, không lấy theo client gửi. Trả object mới. */
export function pinConsultant(
  snapshot: QuoteSnapshot,
  staff: Pick<StaffProfile, 'fullName' | 'phone' | 'zalo' | 'title'>,
): QuoteSnapshot {
  return { ...snapshot, consultant: { name: staff.fullName, phone: staff.phone, zalo: staff.zalo, title: staff.title } };
}

/**
 * Sửa báo giá: giữ tư vấn viên, số, ngày lập và hạn hiệu lực của bản đã lưu, dù ai sửa và client gửi
 * gì. Trả object mới, không sửa đầu vào.
 */
export function pinStoredIdentity(snapshot: QuoteSnapshot, stored: QuoteSnapshot): QuoteSnapshot {
  return {
    ...snapshot,
    consultant: { ...stored.consultant },
    createdAt: stored.createdAt,
    validUntil: stored.validUntil,
    number: stored.number,
  };
}

/** Bước cuối: tính lại từng dòng phí và tổng (không tin số client gửi), rồi kiểm tra số tiền và quà. */
export function finishQuoteSnapshot(s: QuoteSnapshot): ActionResult<QuoteSnapshot> {
  const snapshot = recomputeSnapshot(s);
  const errors = [...validateQuoteInput(snapshot.input), ...validateGifts(snapshot.gifts)];
  if (errors.length > 0) return { ok: false, error: errors[0] };
  return { ok: true, data: snapshot };
}

export interface QuoteRow {
  lead_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  model_name: string;
  variant_name: string;
  total_on_road: number;
  deposit: number;
  remaining: number;
  snapshot: QuoteSnapshot;
}

/** Các cột của `quotes` được ghi. Số, năm, người tạo, ngày tạo do CSDL gán/giữ. */
export function toQuoteRow(snapshot: QuoteSnapshot, leadId: string | null): QuoteRow {
  return {
    lead_id: leadId,
    customer_name: snapshot.customer.name?.trim() || null,
    customer_phone: snapshot.customer.phone?.trim() || null,
    model_name: snapshot.car.modelName,
    variant_name: snapshot.car.variantName,
    total_on_road: snapshot.totals.onRoad,
    deposit: snapshot.totals.deposit,
    remaining: snapshot.totals.remaining,
    snapshot,
  };
}

export function quoteSaveErrorMessage(error: { code?: string; message?: string }): string {
  switch (error.code) {
    case '23514':
      return 'Dữ liệu không hợp lệ';
    case '23503':
      return 'Khách hàng đã chọn không còn trong danh sách. Vui lòng chọn lại khách.';
    default:
      return GENERIC_SAVE_ERROR;
  }
}
