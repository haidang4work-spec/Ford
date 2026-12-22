'use client';

import { useId, useState, useTransition, type FormEvent } from 'react';
import { submitLead } from '@/app/actions/lead';
import { Button, buttonClass } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { LEAD_NEEDS, LEAD_NEED_LABELS, type LeadNeed } from '@/lib/lead-labels';
import { zaloLink } from '@/lib/phone';
import type { LeadFormOptions } from '@/lib/data/public';

interface Props {
  options: LeadFormOptions;
  zalo: string | null;
  defaultModelId?: string | null;
  defaultNeed?: LeadNeed;
}

export function LeadForm({ options, zalo, defaultModelId = null, defaultNeed = 'quote' }: Props) {
  // Trang xe có hai form (trong trang và trong hộp thoại nút nổi): id riêng cho mỗi form.
  const uid = useId();
  const fieldId = (name: string) => `${uid}-${name}`;
  const [modelId, setModelId] = useState(defaultModelId ?? '');
  const [variantId, setVariantId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const variants = options.variants.filter((v) => v.modelId === modelId);

  if (done) {
    return (
      <div role="status" className="space-y-4 py-2 text-center">
        <p className="text-lg font-semibold text-gray-900">Cảm ơn anh/chị! Tư vấn viên sẽ gọi lại trong ít phút.</p>
        {zalo ? (
          <a href={zaloLink(zalo)} target="_blank" rel="noopener noreferrer" className={buttonClass('primary', 'w-full')}>
            Nhắn Zalo cho tư vấn viên
          </a>
        ) : null}
      </div>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? '');
    setError(null);
    startTransition(async () => {
      const res = await submitLead({
        fullName: str('fullName'),
        phone: str('phone'),
        modelId: str('modelId') || null,
        variantId: str('variantId') || null,
        regionId: str('regionId') || null,
        need: str('need') as LeadNeed,
        note: str('note').trim() || null,
        website: str('website'),
      });
      if (res.ok) setDone(true);
      else setError(res.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <Input id={fieldId('fullName')} label="Họ tên" name="fullName" autoComplete="name" required maxLength={100} />
      <Input id={fieldId('phone')} label="Số điện thoại" name="phone" type="tel" inputMode="tel" autoComplete="tel" required />
      <Select id={fieldId('need')} label="Anh/chị cần" name="need" defaultValue={defaultNeed}>
        {LEAD_NEEDS.map((n) => (
          <option key={n} value={n}>
            {LEAD_NEED_LABELS[n]}
          </option>
        ))}
      </Select>
      <Select
        id={fieldId('modelId')}
        label="Dòng xe quan tâm"
        name="modelId"
        value={modelId}
        onChange={(e) => {
          setModelId(e.target.value);
          setVariantId('');
        }}
      >
        <option value="">Chưa chọn</option>
        {options.models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </Select>
      {variants.length > 0 ? (
        <Select id={fieldId('variantId')} label="Phiên bản" name="variantId" value={variantId} onChange={(e) => setVariantId(e.target.value)}>
          <option value="">Chưa chọn</option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
      ) : null}
      {options.regions.length > 0 ? (
        <Select id={fieldId('regionId')} label="Khu vực đăng ký xe" name="regionId" defaultValue="">
          <option value="">Chưa chọn</option>
          {options.regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
      ) : null}
      <div className="flex flex-col gap-1">
        <label htmlFor={fieldId('note')} className="text-sm font-medium text-gray-800">
          Ghi chú (không bắt buộc)
        </label>
        <textarea
          id={fieldId('note')}
          name="note"
          rows={3}
          maxLength={1000}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30"
        />
      </div>
      {/* Ô bẫy cho bot, ẩn với người dùng. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Đang gửi…' : 'Gửi thông tin'}
      </Button>
    </form>
  );
}
