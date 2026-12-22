import type { PublicModelDetail } from '@/lib/data/public';

export function Highlights({ items }: { items: PublicModelDetail['highlights'] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="noi-bat" className="space-y-3">
      <h2 id="noi-bat" className="text-xl font-bold text-gray-900">
        Điểm nổi bật
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((h) => (
          <li key={h.title} className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="font-semibold text-ford">{h.title}</p>
            {h.text ? <p className="mt-1 text-sm text-gray-700">{h.text}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
