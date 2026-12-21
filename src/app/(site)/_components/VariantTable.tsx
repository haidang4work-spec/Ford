import { formatVnd } from '@/lib/money';

export function VariantTable({ variants }: { variants: { id: string; name: string; listPrice: number }[] }) {
  if (variants.length === 0) return null;
  return (
    <section aria-labelledby="phien-ban" className="space-y-3">
      <h2 id="phien-ban" className="text-xl font-bold text-gray-900">
        Phiên bản và giá niêm yết
      </h2>
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Phiên bản</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Giá niêm yết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {variants.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3 font-medium text-gray-900">{v.name}</td>
                <td className="px-4 py-3 text-right font-semibold text-ford">{formatVnd(v.listPrice)} đ</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
