/**
 * Bật/tắt một khóa trong tập "đang bận" (ví dụ từng ô tải ảnh của một form).
 * Theo khóa nên báo trùng không làm lệch số đếm. Không đổi gì thì trả lại đúng tập cũ để React bỏ qua lần vẽ lại.
 */
export function setBusyKey(current: ReadonlySet<string>, key: string, busy: boolean): ReadonlySet<string> {
  if (current.has(key) === busy) return current;
  const next = new Set(current);
  if (busy) next.add(key);
  else next.delete(key);
  return next;
}
