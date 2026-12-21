'use client';

import { useRef, useState, useTransition, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyInput, PercentInput } from '@/components/ui/MoneyInput';
import { Select } from '@/components/ui/Select';
import type { CategoryRow, RegionRow } from '@/lib/data/admin';
import type { ActionResult } from '@/lib/action-result';
import { toPayload, withKeys, type Keyed } from '@/lib/fee-rows';
import { saveCategories, saveRegions } from './actions';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

/** Danh sách sửa tại chỗ + nút Lưu riêng. Mỗi hàng có `key` cục bộ, không gửi lên máy chủ. */
function useRows<T extends { id: string | null; needsReview: boolean }>(initial: T[]) {
  const counter = useRef(0);
  const [rows, setRows] = useState<Keyed<T>[]>(() => withKeys(initial, 'init'));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const update = (key: string, patch: Partial<T>) => {
    setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setMessage(null);
  };
  const remove = (key: string) => {
    setRows((cur) => cur.filter((r) => r.key !== key));
    setMessage(null);
  };
  const add = (row: T) => {
    setRows((cur) => [...cur, { ...row, key: `new-${counter.current++}` }]);
    setMessage(null);
  };
  /** Lưu; thành công thì thay danh sách bằng bản máy chủ trả về (có id thật). */
  const save = (action: (rows: T[]) => Promise<ActionResult<T[]>>) => {
    if (pending) return;
    startTransition(async () => {
      const res = await action(toPayload(rows));
      if (res.ok) {
        setRows(withKeys(res.data, `saved-${counter.current++}`));
        setMessage({ ok: true, text: 'Đã lưu' });
      } else {
        setMessage({ ok: false, text: res.error });
      }
    });
  };
  return { rows, pending, message, update, remove, add, save };
}

function SaveBar({ pending, message, onSave }: { pending: boolean; message: { ok: boolean; text: string } | null; onSave: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
          {message.text}
        </p>
      )}
      <Button disabled={pending} onClick={onSave}>
        {pending ? 'Đang lưu…' : 'Lưu'}
      </Button>
    </div>
  );
}

function RowShell({ review, onReviewed, onRemove, removeLabel, children }: { review: boolean; onReviewed: () => void; onRemove: () => void; removeLabel: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
      {review && (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber">Cần kiểm tra</Badge>
          <Button variant="secondary" onClick={onReviewed}>
            Đã kiểm tra
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">{children}</div>
      <div>
        <Button variant="danger" onClick={onRemove}>
          {removeLabel}
        </Button>
      </div>
    </li>
  );
}

const blankCategory: CategoryRow = {
  id: null, name: '', sortOrder: 0, needsReview: false, lptbMode: 'province', lptbMultiplier: 1, lptbFixedRate: 0,
  lptbZeroNote: null, plateClass: 'car', civilInsuranceFee: 0, inspectionFee: 0, roadFeeYear: 0,
};
const blankRegion: RegionRow = {
  id: null, name: '', sortOrder: 0, active: true, needsReview: false, lptbRate: 0, plateFeeCar: 0, plateFeeOther: 0,
};

function CategoriesSection({ initial }: { initial: CategoryRow[] }) {
  const { rows, pending, message, update, remove, add, save } = useRows(initial);
  return (
    <Section title="Loại xe">
      <ul className="flex flex-col gap-3">
        {rows.map((r, i) => {
          const id = `cat-${r.key}`;
          return (
            <RowShell
              key={r.key}
              review={r.needsReview}
              onReviewed={() => update(r.key, { needsReview: false })}
              onRemove={() => remove(r.key)}
              removeLabel={`Xóa loại xe ${r.name || i + 1}`}
            >
              <Input id={`${id}-name`} label="Tên loại xe" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} />
              <Select id={`${id}-mode`} label="Cách tính lệ phí trước bạ" value={r.lptbMode} onChange={(e) => update(r.key, { lptbMode: e.target.value as CategoryRow['lptbMode'] })}>
                <option value="province">Theo tỉnh × hệ số</option>
                <option value="fixed">Tỷ lệ cố định</option>
              </Select>
              <Select id={`${id}-plate`} label="Loại biển số" value={r.plateClass} onChange={(e) => update(r.key, { plateClass: e.target.value as CategoryRow['plateClass'] })}>
                <option value="car">Ô tô con</option>
                <option value="other">Xe khác</option>
              </Select>
              {r.lptbMode === 'province' ? (
                <Input
                  id={`${id}-mult`}
                  label="Hệ số"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={0}
                  max={9.99}
                  value={Number.isNaN(r.lptbMultiplier) ? '' : r.lptbMultiplier}
                  onChange={(e) => update(r.key, { lptbMultiplier: e.target.value === '' ? NaN : Number(e.target.value) })}
                />
              ) : (
                <PercentInput id={`${id}-fixed`} label="Tỷ lệ cố định" value={r.lptbFixedRate} onChange={(v) => update(r.key, { lptbFixedRate: v })} />
              )}
              <MoneyInput id={`${id}-civil`} label="Bảo hiểm trách nhiệm dân sự (VND)" value={r.civilInsuranceFee} onChange={(v) => update(r.key, { civilInsuranceFee: v ?? 0 })} />
              <MoneyInput id={`${id}-insp`} label="Phí đăng kiểm (VND)" value={r.inspectionFee} onChange={(v) => update(r.key, { inspectionFee: v ?? 0 })} />
              <MoneyInput id={`${id}-road`} label="Phí đường bộ / năm (VND)" value={r.roadFeeYear} onChange={(v) => update(r.key, { roadFeeYear: v ?? 0 })} />
              <div className="md:col-span-2">
                <Input
                  id={`${id}-note`}
                  label="Ghi chú khi lệ phí trước bạ bằng 0"
                  value={r.lptbZeroNote ?? ''}
                  onChange={(e) => update(r.key, { lptbZeroNote: e.target.value === '' ? null : e.target.value })}
                />
              </div>
            </RowShell>
          );
        })}
        {rows.length === 0 && <li className="text-sm text-gray-500">Chưa có loại xe nào.</li>}
      </ul>
      <Button variant="secondary" onClick={() => add(blankCategory)}>
        Thêm loại xe
      </Button>
      <SaveBar pending={pending} message={message} onSave={() => save(async (r) => { const res = await saveCategories(r); return res.ok ? { ok: true, data: res.data.categories } : res; })} />
    </Section>
  );
}

function RegionsSection({ initial }: { initial: RegionRow[] }) {
  const { rows, pending, message, update, remove, add, save } = useRows(initial);
  return (
    <Section title="Tỉnh/thành">
      <ul className="flex flex-col gap-3">
        {rows.map((r, i) => {
          const id = `reg-${r.key}`;
          return (
            <RowShell
              key={r.key}
              review={r.needsReview}
              onReviewed={() => update(r.key, { needsReview: false })}
              onRemove={() => remove(r.key)}
              removeLabel={`Xóa tỉnh/thành ${r.name || i + 1}`}
            >
              <Input id={`${id}-name`} label="Tên tỉnh/thành" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} />
              <PercentInput id={`${id}-rate`} label="Lệ phí trước bạ" value={r.lptbRate} onChange={(v) => update(r.key, { lptbRate: v })} />
              <label className="flex min-h-11 items-center gap-2 text-base text-gray-900">
                <input type="checkbox" className="size-5" checked={r.active} onChange={(e) => update(r.key, { active: e.target.checked })} />
                Đang dùng
              </label>
              <MoneyInput id={`${id}-car`} label="Phí biển số ô tô con (VND)" value={r.plateFeeCar} onChange={(v) => update(r.key, { plateFeeCar: v ?? 0 })} />
              <MoneyInput id={`${id}-other`} label="Phí biển số xe khác (VND)" value={r.plateFeeOther} onChange={(v) => update(r.key, { plateFeeOther: v ?? 0 })} />
            </RowShell>
          );
        })}
        {rows.length === 0 && <li className="text-sm text-gray-500">Chưa có tỉnh/thành nào.</li>}
      </ul>
      <Button variant="secondary" onClick={() => add(blankRegion)}>
        Thêm tỉnh/thành
      </Button>
      <SaveBar pending={pending} message={message} onSave={() => save(async (r) => { const res = await saveRegions(r); return res.ok ? { ok: true, data: res.data.regions } : res; })} />
    </Section>
  );
}

export function FeeTables({ categories, regions }: { categories: CategoryRow[]; regions: RegionRow[] }) {
  return (
    <>
      <CategoriesSection initial={categories} />
      <RegionsSection initial={regions} />
    </>
  );
}
