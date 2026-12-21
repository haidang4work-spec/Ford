/** So sánh danh sách dòng xe cũ và mới của một món quà: cái nào cần xóa, cái nào cần thêm. */
export function diffModelLinks(current: string[], next: string[]): { remove: string[]; add: string[] } {
  const cur = new Set(current);
  const nxt = new Set(next);
  return {
    remove: [...cur].filter((id) => !nxt.has(id)),
    add: [...nxt].filter((id) => !cur.has(id)),
  };
}
