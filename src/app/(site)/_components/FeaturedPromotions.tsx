import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import type { PromotedModel } from '@/lib/data/public';

/** Khối "Khuyến mãi nổi bật" ở trang chủ; không dòng xe nào có khuyến mãi thì ẩn. */
export function FeaturedPromotions({ models }: { models: PromotedModel[] }) {
  if (models.length === 0) return null;
  return (
    <section aria-labelledby="khuyen-mai-noi-bat" className="mx-auto max-w-6xl space-y-4 px-4 pb-8">
      <h2 id="khuyen-mai-noi-bat" className="text-xl font-bold text-gray-900">
        Khuyến mãi nổi bật
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {models.map((m) => (
          <li key={m.id} className="flex flex-col gap-3 rounded-xl bg-amber-50 p-4">
            <h3 className="text-base font-bold text-amber-900">{m.name}</h3>
            <ul className="flex flex-wrap gap-2">
              {m.promotions.map((p, i) => (
                <li key={i} className="max-w-full">
                  <Badge tone="amber">{p}</Badge>
                </li>
              ))}
            </ul>
            <Link href={`/xe/${m.slug}`} className="mt-auto inline-flex min-h-11 items-center self-start font-semibold text-ford">
              Xem {m.name}
              <span aria-hidden="true">&nbsp;→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
