export type Keyed<T> = T & { key: string };

/** Gắn khóa cục bộ cho từng hàng; hàng đã có id dùng luôn id đó. */
export function withKeys<T extends { id: string | null }>(rows: T[], prefix: string): Keyed<T>[] {
  return rows.map((r, i) => ({ ...r, key: r.id ?? `${prefix}-${i}` }));
}

/** Bỏ khóa cục bộ và gán sortOrder theo vị trí để gửi lên máy chủ. */
export function toPayload<T extends object>(rows: Keyed<T>[]): T[] {
  return rows.map((row, i) => {
    const copy: Record<string, unknown> = { ...row, sortOrder: i };
    delete copy.key;
    return copy as T;
  });
}
