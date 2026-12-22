'use client';

import { Button } from '@/components/ui/Button';
import type { ModelForm, VariantForm } from '@/lib/model-schema';

type Spec = ModelForm['specs'][number];

interface Props {
  specs: Spec[];
  variants: VariantForm[];
  onChange: (update: (current: Spec[]) => Spec[]) => void;
}

const cell =
  'min-h-11 w-40 rounded-lg border border-gray-300 bg-white px-2 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30';

/**
 * Bảng thông số: mỗi hàng là một thông số (nhóm + tên), mỗi cột là một phiên bản.
 * Giá trị lưu theo tempId của phiên bản; cột của phiên bản đã xóa sẽ bị bỏ khi lưu.
 */
export function SpecsEditor({ specs, variants, onChange }: Props) {
  const update = (index: number, patch: (s: Spec) => Partial<Spec>) =>
    onChange((cur) => cur.map((s, i) => (i === index ? { ...s, ...patch(s) } : s)));
  const variantName = (v: VariantForm, i: number) => v.name.trim() || `Phiên bản ${i + 1}`;

  function addRow() {
    // Hàng mới cùng nhóm với hàng cuối để nhập liền một nhóm cho nhanh.
    onChange((cur) => [...cur, { group: cur.at(-1)?.group ?? '', label: '', values: {} }]);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-600">Mỗi hàng là một thông số, mỗi cột là một phiên bản. Ô để trống hiện “—” trên trang web.</p>
      {specs.length > 0 && (
        // contain:inline-size: chiều rộng bảng không đẩy các khối cha (flex, min-width:auto) rộng ra quá màn hình.
        <div className="relative overflow-x-auto rounded-lg border border-gray-200 [contain:inline-size]">
          <table className="min-w-max text-left text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th scope="col" className="px-2 py-2 font-semibold">Nhóm</th>
                <th scope="col" className="px-2 py-2 font-semibold">Thông số</th>
                {variants.map((v, i) => (
                  <th key={v.tempId} scope="col" className="max-w-40 truncate px-2 py-2 font-semibold">
                    {variantName(v, i)}
                  </th>
                ))}
                <th scope="col" className="px-2 py-2">
                  <span className="sr-only">Xóa</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {specs.map((s, row) => {
                const rowName = s.label.trim() || `dòng ${row + 1}`;
                return (
                  // Ô nhập có kiểm soát, không giữ trạng thái riêng: dùng vị trí làm key là đủ.
                  <tr key={row} className="border-t border-gray-200">
                    <td className="p-1">
                      <input
                        aria-label={`Nhóm, ${rowName}`}
                        className={cell}
                        placeholder="Động cơ"
                        value={s.group}
                        onChange={(e) => {
                          const group = e.target.value;
                          update(row, () => ({ group }));
                        }}
                      />
                    </td>
                    <td className="p-1">
                      <input
                        aria-label={`Tên thông số, dòng ${row + 1}`}
                        className={cell}
                        placeholder="Công suất"
                        value={s.label}
                        onChange={(e) => {
                          const label = e.target.value;
                          update(row, () => ({ label }));
                        }}
                      />
                    </td>
                    {variants.map((v, i) => (
                      <td key={v.tempId} className="p-1">
                        <input
                          aria-label={`${rowName}, ${variantName(v, i)}`}
                          className={cell}
                          value={s.values[v.tempId] ?? ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            update(row, (cur) => ({ values: { ...cur.values, [v.tempId]: value } }));
                          }}
                        />
                      </td>
                    ))}
                    <td className="p-1">
                      <Button variant="ghost" aria-label={`Xóa thông số ${rowName}`} onClick={() => onChange((cur) => cur.filter((_, i) => i !== row))}>
                        Xóa
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {specs.length === 0 && <p className="text-sm text-gray-500">Chưa có thông số nào.</p>}
      <Button variant="secondary" className="self-start" onClick={addRow}>
        Thêm thông số
      </Button>
    </div>
  );
}
