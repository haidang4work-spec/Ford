'use client';

import { Button } from '@/components/ui/Button';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Select } from '@/components/ui/Select';
import { SortableList } from '@/components/ui/SortableList';
import type { ColorForm, ImageForm } from '@/lib/model-schema';

const FOLDER = 'models';

interface ImageFieldProps {
  label: string;
  url: string | null;
  onChange: (url: string | null) => void;
  /** Đang tải ảnh lên (để form khóa nút Lưu). */
  onBusyChange: (busy: boolean) => void;
}

/** Một ảnh (ảnh đại diện, ảnh màu): xem trước, tải ảnh khác, xóa. */
export function ImageField({ label, url, onChange, onBusyChange }: ImageFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-gray-800">{label}</span>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={label} className="max-h-32 w-auto max-w-full self-start rounded-lg border border-gray-200 object-contain" />
      )}
      <div className="flex flex-wrap gap-2">
        <ImageUploader
          folder={FOLDER}
          label={url ? `Đổi ${label.toLowerCase()}` : `Chọn ${label.toLowerCase()}`}
          onUploaded={(urls) => onChange(urls[0] ?? null)}
          onBusyChange={onBusyChange}
        />
        {url && (
          <Button variant="ghost" onClick={() => onChange(null)}>
            Xóa {label.toLowerCase()}
          </Button>
        )}
      </div>
    </div>
  );
}

interface Props {
  images: ImageForm[];
  colors: ColorForm[];
  /** Nhận hàm cập nhật (ảnh tải xong sau vài giây, danh sách lúc đó có thể đã đổi). */
  onChange: (update: (current: ImageForm[]) => ImageForm[]) => void;
  /** Đang tải ảnh lên (để form khóa nút Lưu). */
  onUploadBusy: (busy: boolean) => void;
}

const keyOf = (img: ImageForm) => img.id ?? img.url;

/** Thư viện ảnh: tải nhiều ảnh một lần, kéo để sắp thứ tự, gắn ảnh với một màu (không bắt buộc). */
export function ImagesEditor({ images, colors, onChange, onUploadBusy }: Props) {
  const update = (key: string, patch: Partial<ImageForm>) =>
    onChange((cur) => cur.map((img) => (keyOf(img) === key ? { ...img, ...patch } : img)));

  return (
    <div className="flex flex-col gap-4">
      {images.length === 0 ? (
        <p className="text-sm text-gray-500">Chưa có ảnh nào.</p>
      ) : (
        <SortableList
          items={images}
          getId={keyOf}
          onReorder={(next) => onChange(() => next)}
          renderItem={(img, handle) => {
            const key = keyOf(img);
            const index = images.indexOf(img);
            return (
              <div className="flex items-start gap-2 rounded-lg border border-gray-200 p-2">
                {handle}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={`Ảnh ${index + 1}`} className="h-16 w-24 shrink-0 rounded-md border border-gray-200 object-cover" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Select
                    id={`image-${key}-color`}
                    label="Màu"
                    value={img.colorRef ?? ''}
                    onChange={(e) => update(key, { colorRef: e.target.value === '' ? null : e.target.value })}
                  >
                    <option value="">Không gắn màu</option>
                    {colors.map((c, ci) => (
                      <option key={c.tempId} value={c.tempId}>
                        {c.name.trim() || `Màu ${ci + 1}`}
                      </option>
                    ))}
                  </Select>
                  <Button variant="ghost" className="self-start" onClick={() => onChange((cur) => cur.filter((x) => keyOf(x) !== key))}>
                    Xóa ảnh {index + 1}
                  </Button>
                </div>
              </div>
            );
          }}
        />
      )}
      <ImageUploader
        folder={FOLDER}
        multiple
        label="Tải ảnh lên"
        onUploaded={(urls) => onChange((cur) => [...cur, ...urls.map((url) => ({ id: null, url, colorRef: null }))])}
        onBusyChange={onUploadBusy}
      />
    </div>
  );
}
