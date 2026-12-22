import { z } from 'zod';

export interface QuoteFilters {
  q: string;
  createdBy: string | null;
  month: string | null;
  page: number;
}

export interface QuoteListRow {
  id: string;
  number: string;
  createdAt: string;
  customerName: string | null;
  modelName: string;
  variantName: string;
  totalOnRoad: number;
  createdByName: string;
}

export const PAGE_SIZE = 20;
/** Số trang (tối thiểu 1, kể cả khi không có báo giá). */
export function lastPage(total: number, perPage: number = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / perPage));
}

/** Trang thực sự phục vụ: kẹp vào [1, trang cuối]. */
export function clampPage(page: number, total: number, perPage: number = PAGE_SIZE): number {
  return Math.min(Math.max(1, page), lastPage(total, perPage));
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // Việt Nam không có giờ mùa hè
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? '';
}

/** Đọc bộ lọc từ URL (khóa tiếng Việt: q, nguoi-tao, thang, trang). Giá trị sai → mặc định. */
export function parseQuoteFilters(sp: SearchParams): QuoteFilters {
  const createdBy = z.guid().safeParse(first(sp['nguoi-tao']));
  const month = first(sp.thang);
  const page = Number(first(sp.trang));
  return {
    q: first(sp.q),
    createdBy: createdBy.success ? createdBy.data : null,
    month: MONTH.test(month) ? month : null,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** 'YYYY-MM' → [đầu tháng, đầu tháng sau) theo giờ Việt Nam, dạng ISO UTC. */
export function monthRange(month: string): { from: string; to: string } {
  const m = MONTH.exec(month);
  if (!m) throw new Error(`Tháng không hợp lệ: ${month}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const at = (year: number, monthIndex: number) => new Date(Date.UTC(year, monthIndex, 1) - VN_OFFSET_MS).toISOString();
  return { from: at(y, mo - 1), to: at(y, mo) };
}

/** Chuẩn hóa chuỗi tìm kiếm trước khi đưa vào bộ lọc `.or()` của PostgREST: bỏ ký tự đổi cú pháp. */
export function sanitizeSearch(raw: string): string {
  return raw
    .replace(/[,()*%\\:"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .trim();
}

/** Mệnh đề `.or()` tìm theo số, khách, SĐT, xe. Không có gì để tìm → null. */
export function searchOrClause(raw: string): string | null {
  const q = sanitizeSearch(raw);
  if (!q) return null;
  return ['number', 'customer_name', 'customer_phone', 'model_name'].map((c) => `${c}.ilike.%${q}%`).join(',');
}

/** Hàng `quotes` (kèm profiles(full_name)) → hàng danh sách. */
export function toQuoteListRow(r: Record<string, unknown>): QuoteListRow {
  const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
  const creator = p && typeof p === 'object' ? (p as { full_name?: unknown }).full_name : null;
  const name = typeof r.customer_name === 'string' ? r.customer_name.trim() : '';
  return {
    id: String(r.id),
    number: String(r.number),
    createdAt: String(r.created_at),
    customerName: name || null,
    modelName: String(r.model_name),
    variantName: String(r.variant_name),
    totalOnRoad: Number(r.total_on_road),
    createdByName: typeof creator === 'string' && creator.trim() ? creator : '—',
  };
}
