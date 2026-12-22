const VN_TZ = 'Asia/Ho_Chi_Minh';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // Việt Nam không có giờ mùa hè

/** ISO → dd/mm/yyyy theo giờ Việt Nam. */
export function formatDateVi(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

/** Năm theo giờ Việt Nam (dùng cho số báo giá). */
export function vnYear(iso: string): number {
  return new Date(new Date(iso).getTime() + VN_OFFSET_MS).getUTCFullYear();
}
