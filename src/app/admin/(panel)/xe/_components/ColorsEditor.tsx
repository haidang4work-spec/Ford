'use client';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SortableList } from '@/components/ui/SortableList';
import { blankColor } from '@/lib/model-form';
import type { ColorForm } from '@/lib/model-schema';
import { ImageField } from './ImagesEditor';

const HEX = /^#[0-9a-fA-F]{6}$/;

interface Props {
  colors: ColorForm[];
  /** Nhận hàm cập nhật (ảnh màu tải xong sau vài giây, danh sách lúc đó có thể đã đổi). */
  onChange: (update: (current: ColorForm[]) => ColorForm[]) => void;
  /** Ô ảnh màu `key` đang tải ảnh lên (để form khóa nút Lưu). */
  onUploadBusy: (key: string, busy: boolean) => void;
}

/** Màu xe: tên, mã màu, ảnh riêng; kéo để sắp thứ tự. */
export function ColorsEditor({ colors, onChange, onUploadBusy }: Props) {
  const update = (tempId: string, patch: Partial<ColorForm>) =>
    onChange((cur) => cur.map((c) => (c.tempId === tempId ? { ...c, ...patch } : c)));

  return (
    <div className="flex flex-col gap-4">
      {colors.length === 0 ? (
        <p className="text-sm text-gray-500">Chưa có màu nào.</p>
      ) : (
        <SortableList
          items={colors}
          getId={(c) => c.tempId}
          onReorder={(next) => onChange(() => next)}
          renderItem={(c, handle) => {
            const index = colors.indexOf(c);
            const id = `color-${c.tempId}`;
            const title = c.name.trim() || `Màu ${index + 1}`;
            return (
              <div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
                <div className="flex items-center gap-2">
                  {handle}
                  <span
                    aria-hidden="true"
                    className="size-6 shrink-0 rounded-full border border-gray-300"
                    style={{ backgroundColor: c.hex && HEX.test(c.hex) ? c.hex : 'transparent' }}
                  />
                  <span className="min-w-0 flex-1 truncate font-semibold text-gray-900">{title}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Input id={`${id}-name`} label="Tên màu" value={c.name} onChange={(e) => update(c.tempId, { name: e.target.value })} />
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <Input
                        id={`${id}-hex`}
                        label="Mã màu"
                        placeholder="#1A2B3C"
                        value={c.hex ?? ''}
                        onChange={(e) => update(c.tempId, { hex: e.target.value.trim() === '' ? null : e.target.value.trim() })}
                      />
                    </div>
                    <input
                      type="color"
                      aria-label={`Chọn mã màu cho ${title}`}
                      value={c.hex && HEX.test(c.hex) ? c.hex.toLowerCase() : '#000000'}
                      onChange={(e) => update(c.tempId, { hex: e.target.value })}
                      className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-gray-300 bg-white p-1"
                    />
                  </div>
                </div>
                <ImageField
                  label="Ảnh màu"
                  url={c.imageUrl}
                  onChange={(imageUrl) => update(c.tempId, { imageUrl })}
                  onBusyChange={(busy) => onUploadBusy(`color:${c.tempId}`, busy)}
                />
                <div>
                  <Button variant="danger" aria-label={`Xóa màu ${title}`} onClick={() => onChange((cur) => cur.filter((x) => x.tempId !== c.tempId))}>
                    Xóa màu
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
          const color = blankColor();
          onChange((cur) => [...cur, color]);
        }}
      >
        Thêm màu
      </Button>
    </div>
  );
}
