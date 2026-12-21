import Link from 'next/link';
import type { PublicModelCard } from '@/lib/data/public';
import { formatVnd } from '@/lib/money';
import { Badge } from '@/components/ui/Badge';
import { ImagePlaceholder, ModelImage } from './ModelImage';

export function ModelCard({ model }: { model: PublicModelCard }) {
  return (
    <Link
      href={`/xe/${model.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ford"
    >
      <div className="relative aspect-[16/10] w-full bg-gray-200">
        {model.heroImageUrl ? (
          <ModelImage src={model.heroImageUrl} alt={model.name} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        ) : (
          <ImagePlaceholder name={model.name} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-lg font-bold text-gray-900 group-hover:text-ford">{model.name}</h3>
        {model.tagline ? <p className="text-sm text-gray-600">{model.tagline}</p> : null}
        <p className="text-sm font-semibold text-ford">
          {model.minPrice !== null ? `Giá niêm yết từ ${formatVnd(model.minPrice)} đ` : 'Liên hệ để biết giá'}
        </p>
        {model.promotions.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {model.promotions.slice(0, 2).map((p) => (
              <Badge key={p} tone="amber">
                {p}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>
    </Link>
  );
}
