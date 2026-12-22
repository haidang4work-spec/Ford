import Link from 'next/link';
import { BODY_FILTERS, type BodyFilter } from '@/lib/data/public';

export function ModelFilterChips({ active }: { active: BodyFilter }) {
  return (
    <nav aria-label="Lọc dòng xe" className="flex gap-2 overflow-x-auto pb-1">
      {BODY_FILTERS.map((f) => {
        const on = f.value === active;
        return (
          <Link
            key={f.value}
            href={f.value === 'tat-ca' ? '/' : `/?loai=${f.value}`}
            scroll={false}
            aria-current={on ? 'true' : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${
              on ? 'border-ford bg-ford text-white' : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
            }`}
          >
            {f.label}
          </Link>
        );
      })}
    </nav>
  );
}
