import { z } from 'zod';
import { formatDateVi } from '@/lib/dates';
import { LEAD_STATUSES, type LeadNeed, type LeadStatus } from '@/lib/lead-labels';
import { sanitizeSearch } from '@/lib/quote-filters';

export interface LeadFilters {
  status: LeadStatus | null;
  q: string;
  page: number;
}

export interface LeadRow {
  id: string;
  fullName: string;
  phone: string;
  modelName: string | null;
  regionName: string | null;
  need: LeadNeed;
  status: LeadStatus;
  note: string | null;
  internalNote: string | null;
  createdAt: string;
}

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? '';
}

/** Đọc bộ lọc từ URL (khóa tiếng Việt: trang-thai, q, trang). Giá trị sai → mặc định. */
export function parseLeadFilters(sp: SearchParams): LeadFilters {
  const status = LEAD_STATUSES.find((s) => s === first(sp['trang-thai'])) ?? null;
  const page = Number(first(sp.trang));
  return {
    status,
    q: sanitizeSearch(first(sp.q)),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** Mệnh đề `.or()` tìm theo tên và SĐT (có thêm SĐT đã bỏ dấu cách, dấu chấm). Không có gì để tìm → null. */
export function leadSearchOrClause(raw: string): string | null {
  const q = sanitizeSearch(raw);
  if (!q) return null;
  const parts = [`full_name.ilike.%${q}%`, `phone.ilike.%${q}%`];
  const compact = q.replace(/[\s.]/g, '');
  if (/\d/.test(q) && compact !== q) parts.push(`phone.ilike.%${compact}%`);
  return parts.join(',');
}

/** Dữ liệu cập nhật khách: ít nhất một trường; ghi chú rỗng → null. */
export const updateLeadSchema = z.object({
  id: z.guid(),
  patch: z
    .object({
      status: z.enum(LEAD_STATUSES).optional(),
      internalNote: z
        .string()
        .trim()
        .max(2000, 'Ghi chú tối đa 2000 ký tự')
        .transform((s) => (s === '' ? null : s))
        .optional(),
    })
    .refine((p) => p.status !== undefined || p.internalNote !== undefined, { message: 'Không có gì để cập nhật' }),
});

function embeddedName(v: unknown): string | null {
  const o = Array.isArray(v) ? v[0] : v;
  const name = o && typeof o === 'object' ? (o as { name?: unknown }).name : null;
  return typeof name === 'string' && name.trim() ? name : null;
}

/** Hàng `leads` (kèm models(name), regions(name)) → LeadRow. */
export function toLeadRow(r: Record<string, unknown>): LeadRow {
  return {
    id: String(r.id),
    fullName: String(r.full_name),
    phone: String(r.phone),
    modelName: embeddedName(r.models),
    regionName: embeddedName(r.regions),
    need: r.need as LeadNeed,
    status: r.status as LeadStatus,
    note: typeof r.note === 'string' && r.note.trim() ? r.note : null,
    internalNote: typeof r.internal_note === 'string' ? r.internal_note : null,
    createdAt: String(r.created_at),
  };
}

/** "5 phút trước", "vừa xong"… Từ 7 ngày trở đi: dd/mm/yyyy giờ Việt Nam. */
export function timeAgoVi(iso: string, now: Date): string {
  const diff = now.getTime() - new Date(iso).getTime();
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  if (diff < MIN) return 'vừa xong';
  if (diff < HOUR) return `${Math.floor(diff / MIN)} phút trước`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} giờ trước`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} ngày trước`;
  return formatDateVi(iso);
}
