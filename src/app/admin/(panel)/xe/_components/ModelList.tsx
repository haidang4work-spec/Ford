'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { SortableList } from '@/components/ui/SortableList';
import type { AdminModelItem } from '@/lib/data/admin';
import { callAction } from '@/lib/call-action';
import { BODY_TYPE_LABELS } from '@/lib/model-schema';
import { reorderModels, setModelPublished } from '../actions';

/** Danh sách dòng xe: kéo thả để sắp thứ tự (lưu ngay khi thả), công tắc hiển thị. */
export function ModelList({ initial }: { initial: AdminModelItem[] }) {
  const [items, setItems] = useState(initial);
  const [ordering, setOrdering] = useState(false);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function reorder(next: AdminModelItem[]) {
    const previous = items;
    setItems(next);
    setError(null);
    setOrdering(true);
    const res = await callAction(() => reorderModels(next.map((m) => m.id)));
    setOrdering(false);
    if (!res.ok) {
      // Về thứ tự cũ nhưng giữ trạng thái hiển thị mới nhất của từng xe.
      setItems((cur) => previous.map((p) => cur.find((m) => m.id === p.id) ?? p));
      setError(res.error);
    }
  }

  async function togglePublished(id: string, published: boolean) {
    const patch = (value: boolean) => setItems((cur) => cur.map((m) => (m.id === id ? { ...m, published: value } : m)));
    patch(published);
    setError(null);
    setBusy((cur) => new Set(cur).add(id));
    const res = await callAction(() => setModelPublished(id, published));
    setBusy((cur) => {
      const next = new Set(cur);
      next.delete(id);
      return next;
    });
    if (!res.ok) {
      patch(!published);
      setError(res.error);
    }
  }

  if (items.length === 0) {
    return <p className="rounded-xl border border-gray-200 bg-white p-4 text-gray-600">Chưa có xe nào. Bấm “Thêm xe” để tạo.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-600">Kéo nút bên trái để sắp thứ tự hiển thị trên trang web.</p>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <SortableList
        items={items}
        getId={(m) => m.id}
        onReorder={(next) => void reorder(next)}
        disabled={ordering}
        renderItem={(m, handle) => (
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-2">
            {handle}
            <Link href={`/admin/xe/${m.id}`} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-1 hover:bg-gray-50">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate font-semibold text-gray-900">{m.name}</span>
                {m.needsReview && <Badge tone="amber">Cần kiểm tra</Badge>}
              </span>
              <span className="text-sm text-gray-500">
                {BODY_TYPE_LABELS[m.bodyType]} · {m.variantCount} phiên bản
              </span>
            </Link>
            <label className="flex min-h-11 shrink-0 items-center gap-2 px-2 text-sm font-medium text-gray-800">
              <input
                type="checkbox"
                className="size-5"
                checked={m.published}
                disabled={busy.has(m.id)}
                aria-label={`Hiển thị ${m.name} trên trang web`}
                onChange={(e) => void togglePublished(m.id, e.target.checked)}
              />
              Hiển thị
            </label>
          </div>
        )}
      />
    </div>
  );
}
