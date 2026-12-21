const SUFFIX_MULTIPLIER: Record<string, number> = {
  k: 1_000,
  nghìn: 1_000,
  ngàn: 1_000,
  tr: 1_000_000,
  triệu: 1_000_000,
  ty: 1_000_000_000,
  tỷ: 1_000_000_000,
  tỉ: 1_000_000_000,
};

/** Số nguyên VND → "1.699.000.000". */
export function formatVnd(n: number): string {
  const sign = n < 0 ? '-' : '';
  return sign + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Đọc số tiền người dùng gõ ("900tr", "1,5 tỷ", "2.599.000.000 đ"). Sai → null. */
export function parseMoneyInput(raw: string): number | null {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/\s*(vnđ|vnd|đ)$/, '')
    .trim();
  if (!s) return null;

  const withSuffix = /^(\d+(?:[.,]\d+)?)\s*(k|nghìn|ngàn|tr|triệu|ty|tỷ|tỉ)$/.exec(s);
  if (withSuffix) {
    const value = Number(withSuffix[1].replace(',', '.'));
    return Math.round(value * SUFFIX_MULTIPLIER[withSuffix[2]]);
  }

  const digits = s.replace(/[.,\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** "12" → 0.12, "1,4" → 0.014. Ngoài 0–100 hoặc sai → null. */
export function parsePercentInput(raw: string): number | null {
  const s = raw.trim().replace('%', '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const percent = Number(s);
  if (percent > 100) return null;
  return Math.round(percent * 100) / 10000;
}

/** 0.12 → "12", 0.014 → "1,4". */
export function formatPercent(rate: number): string {
  return String(Math.round(rate * 10000) / 100).replace('.', ',');
}
