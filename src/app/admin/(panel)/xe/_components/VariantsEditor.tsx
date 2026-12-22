'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { SortableList } from '@/components/ui/SortableList';
import { blankVariant } from '@/lib/model-form';
import type { VariantForm } from '@/lib/model-schema';

interface Props {
  variants: VariantForm[];
  /** tempId của phiên bản còn cờ "Cần kiểm tra". */
  reviewIds: ReadonlySet<string>;
  onChange: (update: (current: VariantForm[]) => VariantForm[]) => void;
}

/** Phiên bản & giá. Giá tính lệ phí trước bạ theo giá niêm yết cho tới khi sửa tay. */
export function VariantsEditor({ variants, reviewIds, onChange }: Props) {
  // Phiên bản đã có: coi là đã sửa tay khi hai giá khác nhau. Chỉ là trạng thái cục bộ, không gửi lên máy chủ.
  const [lptbEdited, setLptbEdited] = useState<ReadonlySet<string>>(
    () => new Set(variants.filter((v) => v.lptbBasePrice !== v.listPrice).map((v) => v.tempId)),
  );

  const update = (tempId: string, patch: (v: VariantForm) => Partial<VariantForm>) =>
    onChange((cur) => cur.map((v) => (v.tempId === tempId ? { ...v, ...patch(v) } : v)));

  function setListPrice(tempId: string, listPrice: number) {
    const follow = !lptbEdited.has(tempId);
    update(tempId, () => (follow ? { listPrice, lptbBasePrice: listPrice } : { listPrice }));
  }

  function setLptbBasePrice(v: VariantForm, lptbBasePrice: number) {
    setLptbEdited((cur) => {
      const next = new Set(cur);
      if (lptbBasePrice === v.listPrice) next.delete(v.tempId);
      else next.add(v.tempId);
      return next;
    });
    update(v.tempId, () => ({ lptbBasePrice }));
  }

  return (
    <div className="flex flex-col gap-4">
      {variants.length === 0 ? (
        <p className="text-sm text-red-600">Cần ít nhất 1 phiên bản.</p>
      ) : (
        <SortableList
          items={variants}
          getId={(v) => v.tempId}
          onReorder={(next) => onChange(() => next)}
          renderItem={(v, handle) => {
            const index = variants.indexOf(v);
            const id = `variant-${v.tempId}`;
            const title = v.name.trim() || `Phiên bản ${index + 1}`;
            return (
              <div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {handle}
                  <span className="min-w-0 flex-1 truncate font-semibold text-gray-900">{title}</span>
                  {reviewIds.has(v.tempId) && <Badge tone="amber">Cần kiểm tra</Badge>}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Input id={`${id}-name`} label="Tên phiên bản" value={v.name} onChange={(e) => update(v.tempId, () => ({ name: e.target.value }))} />
                  <MoneyInput
                    id={`${id}-list`}
                    label="Giá niêm yết (VND)"
                    value={v.listPrice === 0 ? null : v.listPrice}
                    onChange={(price) => setListPrice(v.tempId, price ?? 0)}
                  />
                  <MoneyInput
                    id={`${id}-lptb`}
                    label="Giá tính lệ phí trước bạ (VND)"
                    hint="Mặc định bằng giá niêm yết"
                    value={v.lptbBasePrice === 0 && v.listPrice === 0 ? null : v.lptbBasePrice}
                    onChange={(price) => setLptbBasePrice(v, price ?? 0)}
                  />
                  <MoneyInput
                    id={`${id}-discount`}
                    label="Giảm giá mặc định (VND)"
                    hint="Chỉ dùng nội bộ khi tạo báo giá"
                    value={v.defaultDiscount}
                    onChange={(price) => update(v.tempId, () => ({ defaultDiscount: price ?? 0 }))}
                  />
                </div>
                <label className="flex min-h-11 items-center gap-2 text-base text-gray-900">
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={v.published}
                    onChange={(e) => update(v.tempId, () => ({ published: e.target.checked }))}
                  />
                  Hiển thị trên trang web
                </label>
                <div>
                  <Button
                    variant="danger"
                    aria-label={`Xóa phiên bản ${title}`}
                    onClick={() => onChange((cur) => cur.filter((x) => x.tempId !== v.tempId))}
                  >
                    Xóa phiên bản
                  </Button>
                </div>
              </div>
            );
          }}
        />
      )}
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => {
          const variant = blankVariant();
          onChange((cur) => [...cur, variant]);
        }}
      >
        Thêm phiên bản
      </Button>
    </div>
  );
}
