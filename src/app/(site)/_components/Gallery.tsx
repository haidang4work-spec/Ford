'use client';

import { useState } from 'react';
import type { PublicModelDetail } from '@/lib/data/public';
import { galleryUrls, imageForColor } from '@/lib/gallery';
import { ImagePlaceholder, ModelImage } from './ModelImage';

type Props = Pick<PublicModelDetail, 'name' | 'heroImageUrl' | 'images' | 'colors'>;

/** Thư viện ảnh của trang xe. Bấm chọn màu thì ảnh lớn đổi theo màu; lúc mới mở chưa chọn màu nào. */
export function Gallery(model: Props) {
  const [colorId, setColorId] = useState<string | null>(null);
  const [, ...rest] = galleryUrls(model);
  const main = imageForColor(model, colorId);
  const color = model.colors.find((c) => c.id === colorId);
  return (
    <section aria-label="Hình ảnh" className="space-y-2">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-gray-200">
        {main ? (
          <ModelImage
            src={main}
            alt={color ? `${model.name} màu ${color.name}` : model.name}
            priority
            sizes="(min-width: 1024px) 60vw, 100vw"
          />
        ) : (
          <ImagePlaceholder name={model.name} />
        )}
      </div>
      {rest.length > 0 ? (
        <ul className="flex snap-x gap-2 overflow-x-auto pb-1">
          {rest.map((u, i) => (
            <li key={u} className="relative aspect-[16/10] w-40 shrink-0 snap-start overflow-hidden rounded-lg bg-gray-200">
              <ModelImage src={u} alt={`${model.name} - ảnh ${i + 2}`} sizes="160px" />
            </li>
          ))}
        </ul>
      ) : null}
      {model.colors.length > 0 ? (
        <ul aria-label="Màu xe" className="flex flex-wrap gap-2 pt-1">
          {model.colors.map((c) => {
            const selected = c.id === colorId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setColorId(selected ? null : c.id)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${
                    selected ? 'border-ford bg-blue-50 font-semibold text-ford' : 'border-gray-200 text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <span
                    aria-hidden
                    className="inline-block size-5 rounded-full border border-gray-300 bg-gray-100"
                    style={c.hex ? { backgroundColor: c.hex } : undefined}
                  />
                  {c.name}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
