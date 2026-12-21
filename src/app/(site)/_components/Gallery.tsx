import type { PublicModelDetail } from '@/lib/data/public';
import { ImagePlaceholder, ModelImage } from './ModelImage';

export function Gallery({ model }: { model: PublicModelDetail }) {
  const urls = [model.heroImageUrl, ...model.images.map((i) => i.url)].filter(
    (u, i, all): u is string => !!u && all.indexOf(u) === i,
  );
  const [first, ...rest] = urls;
  return (
    <section aria-label="Hình ảnh" className="space-y-2">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-gray-200">
        {first ? (
          <ModelImage src={first} alt={model.name} priority sizes="(min-width: 1024px) 60vw, 100vw" />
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
          {model.colors.map((c) => (
            <li key={c.id} className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-3 py-1 text-sm">
              <span
                aria-hidden
                className="inline-block size-4 rounded-full border border-gray-300 bg-gray-100"
                style={c.hex ? { backgroundColor: c.hex } : undefined}
              />
              {c.name}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
