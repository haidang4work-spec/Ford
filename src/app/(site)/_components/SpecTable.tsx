import type { PublicModelDetail } from '@/lib/data/public';

/** Chỉ hiện cột của phiên bản đang công khai; `specs` có thể còn id của phiên bản đã ẩn. */
export function SpecTable({
  specs,
  variants,
}: {
  specs: PublicModelDetail['specs'];
  variants: PublicModelDetail['variants'];
}) {
  const rows = specs.filter((s) => variants.some((v) => s.values[v.id]));
  if (rows.length === 0 || variants.length === 0) return null;

  const groups: { group: string; rows: typeof rows }[] = [];
  for (const r of rows) {
    const g = groups.find((x) => x.group === r.group);
    if (g) g.rows.push(r);
    else groups.push({ group: r.group, rows: [r] });
  }

  return (
    <section aria-labelledby="thong-so" className="space-y-3">
      <h2 id="thong-so" className="text-xl font-bold text-gray-900">
        Thông số kỹ thuật
      </h2>
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-max text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Thông số</th>
              {variants.map((v) => (
                <th key={v.id} scope="col" className="px-4 py-3 font-semibold">{v.name}</th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.group} className="divide-y divide-gray-100 border-t border-gray-200">
              {g.group ? (
                <tr className="bg-gray-50">
                  <th colSpan={variants.length + 1} scope="colgroup" className="px-4 py-2 text-xs font-bold uppercase text-ford">
                    {g.group}
                  </th>
                </tr>
              ) : null}
              {g.rows.map((r) => (
                <tr key={`${g.group}-${r.label}`}>
                  <th scope="row" className="px-4 py-3 font-medium text-gray-700">{r.label}</th>
                  {variants.map((v) => (
                    <td key={v.id} className="px-4 py-3 text-gray-900">{r.values[v.id] ?? '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
