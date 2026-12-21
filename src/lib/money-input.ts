import { parseMoneyInput, parsePercentInput } from '@/lib/money';

export interface CommitResult<T> {
  value: T;
  error: string | null;
}

/** Khi rời ô tiền: rỗng → null; sai → giữ giá trị cũ kèm lỗi. */
export function commitMoneyText(text: string, previous: number | null): CommitResult<number | null> {
  if (!text.trim()) return { value: null, error: null };
  const parsed = parseMoneyInput(text);
  if (parsed === null) return { value: previous, error: 'Số tiền không hợp lệ' };
  return { value: parsed, error: null };
}

/** Khi rời ô phần trăm: sai hoặc rỗng → giữ tỷ lệ cũ kèm lỗi. */
export function commitPercentText(text: string, previous: number): CommitResult<number> {
  const parsed = parsePercentInput(text);
  if (parsed === null) return { value: previous, error: 'Tỷ lệ không hợp lệ' };
  return { value: parsed, error: null };
}
