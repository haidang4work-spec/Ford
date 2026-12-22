'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select } from '@/components/ui/Select';
import { callAction } from '@/lib/call-action';
import { formatVnd } from '@/lib/money';
import type { GiftForm } from '@/lib/gift-schema';
import { deleteGift, saveGift } from './actions';

interface ModelOption { id: string; name: string }

const blank: GiftForm = { id: null, name: '', kind: 'accessory', defaultValue: null, active: true, modelIds: [] };

/** Form sửa một quà tặng, nằm trong Dialog. Lưu xong thì đóng và làm mới dữ liệu từ máy chủ. */
function GiftEditor({ gift, models, onDone }: { gift: GiftForm; models: ModelOption[]; onDone: (status?: string) => void }) {
  const router = useRouter();
  const [form, setForm] = useState<GiftForm>(gift);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const allTicked = models.length > 0 && models.every((m) => form.modelIds.includes(m.id));

  const patch = (p: Partial<GiftForm>) => {
    setForm((f) => ({ ...f, ...p }));
    setMessage(null);
  };
  const toggle = (id: string) =>
    patch({ modelIds: form.modelIds.includes(id) ? form.modelIds.filter((x) => x !== id) : [...form.modelIds, id] });

  const save = () => {
    if (pending) return;
    startTransition(async () => {
      const res = await callAction(() => saveGift(form));
      if (!res.ok) return setMessage({ ok: false, text: res.error });
      router.refresh();
      onDone('Đã lưu');
    });
  };
  const remove = () => {
    if (pending || form.id === null) return;
    const id = form.id;
    startTransition(async () => {
      const res = await callAction(() => deleteGift(id));
      if (!res.ok) {
        setConfirmDelete(false);
        return setMessage({ ok: false, text: res.error });
      }
      router.refresh();
      onDone('Đã xóa');
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Input id="gift-name" label="Tên quà tặng" value={form.name} onChange={(e) => patch({ name: e.target.value })} />
      <Select
        id="gift-kind"
        label="Loại"
        value={form.kind}
        onChange={(e) => {
          const kind = e.target.value as GiftForm['kind'];
          patch(kind === 'accessory' ? { kind, defaultValue: null } : { kind });
        }}
      >
        <option value="accessory">Tặng kèm (không ghi giá)</option>
        <option value="valued">Ưu đãi có giá trị</option>
      </Select>
      {form.kind === 'valued' && (
        <MoneyInput id="gift-value" label="Giá trị mặc định (VND)" value={form.defaultValue} onChange={(v) => patch({ defaultValue: v })} />
      )}
      <label className="flex min-h-11 items-center gap-2 text-base text-gray-900">
        <input type="checkbox" className="size-5" checked={form.active} onChange={(e) => patch({ active: e.target.checked })} />
        Đang dùng
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium text-gray-700">Áp dụng cho dòng xe</legend>
        <Button variant="secondary" onClick={() => patch({ modelIds: allTicked ? [] : models.map((m) => m.id) })}>
          {allTicked ? 'Bỏ chọn tất cả' : 'Tất cả các xe'}
        </Button>
        {models.map((m) => (
          <label key={m.id} className="flex min-h-11 items-center gap-2 text-base text-gray-900">
            <input type="checkbox" className="size-5" checked={form.modelIds.includes(m.id)} onChange={() => toggle(m.id)} />
            {m.name}
          </label>
        ))}
        {models.length === 0 && <p className="text-sm text-gray-500">Chưa có dòng xe nào.</p>}
      </fieldset>
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
          {message.text}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={save}>
          {pending ? 'Đang lưu…' : 'Lưu'}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={() => onDone()}>
          Hủy
        </Button>
        {form.id !== null && (
          <Button variant="danger" disabled={pending} onClick={() => setConfirmDelete(true)}>
            Xóa
          </Button>
        )}
      </div>
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Xóa quà tặng này?">
        <p className="mb-4 text-base text-gray-700">Báo giá cũ vẫn giữ nguyên. Nếu chỉ muốn ẩn, hãy bỏ tick “Đang dùng”.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" disabled={pending} onClick={remove}>
            Xóa
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => setConfirmDelete(false)}>
            Hủy
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export function GiftManager({ gifts, models }: { gifts: GiftForm[]; models: ModelOption[] }) {
  const [editing, setEditing] = useState<GiftForm | null>(null);
  // Đổi `session` để dựng lại form từ đầu mỗi lần mở.
  const [session, setSession] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const open = (g: GiftForm) => {
    setSession((s) => s + 1);
    setEditing(g);
    setStatus(null);
  };
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(null), 4000);
    return () => clearTimeout(t);
  }, [status]);

  return (
    <>
      <div>
        <Button onClick={() => open(blank)}>Thêm quà tặng</Button>
        {status && (
          <p role="status" className="mt-2 text-sm text-green-700">
            {status}
          </p>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {gifts.map((g) => (
          <li key={g.id} className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-gray-900">{g.name}</h2>
              {!g.active && <Badge>Ngừng dùng</Badge>}
            </div>
            <p className="text-sm text-gray-600">
              {g.kind === 'valued' && g.defaultValue !== null ? `Ưu đãi ${formatVnd(g.defaultValue)} đ` : 'Tặng kèm'}
              {' · '}
              {models.length > 0 && g.modelIds.length >= models.length ? 'Tất cả các xe' : `${g.modelIds.length} dòng xe`}
            </p>
            <div>
              <Button variant="secondary" onClick={() => open(g)}>
                Sửa
              </Button>
            </div>
          </li>
        ))}
        {gifts.length === 0 && <li className="text-sm text-gray-500">Chưa có quà tặng nào.</li>}
      </ul>
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? 'Sửa quà tặng' : 'Thêm quà tặng'} variant="sheet">
        {editing && <GiftEditor key={session} gift={editing} models={models} onDone={(msg) => {
              setEditing(null);
              if (msg) setStatus(msg);
            }} />}
      </Dialog>
    </>
  );
}
