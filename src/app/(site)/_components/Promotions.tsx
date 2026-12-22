import { Badge } from '@/components/ui/Badge';

export function Promotions({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="uu-dai" className="space-y-2 rounded-xl bg-amber-50 p-4">
      <h2 id="uu-dai" className="text-base font-bold text-amber-900">
        Ưu đãi
      </h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((p) => (
          <li key={p}>
            <Badge tone="amber">{p}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
