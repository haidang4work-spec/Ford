'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { MoneyInput, PercentInput } from '@/components/ui/MoneyInput';
import { FEE_KEYS } from '@/lib/quote/types';
import type { AdminSettings } from '@/lib/data/admin';
import { saveSettings } from './actions';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

function ImageField({ label, url, folder, onChange }: { label: string; url: string | null; folder: string; onChange: (u: string | null) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-gray-800">{label}</span>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={label} className="max-h-32 w-auto max-w-full self-start rounded-lg border border-gray-200 object-contain" />
      )}
      <div className="flex flex-wrap gap-2">
        <ImageUploader folder={folder} label={url ? 'Đổi ảnh' : 'Chọn ảnh'} onUploaded={(urls) => onChange(urls[0] ?? null)} />
        {url && (
          <Button variant="ghost" onClick={() => onChange(null)}>
            Xóa ảnh
          </Button>
        )}
      </div>
    </div>
  );
}

export function SettingsForm({ initial }: { initial: AdminSettings }) {
  const [s, setS] = useState<AdminSettings>(initial);
  const [newEmail, setNewEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const set = <K extends keyof AdminSettings>(key: K, value: AdminSettings[K]) => {
    setS((cur) => ({ ...cur, [key]: value }));
    setMessage(null);
  };
  const orNull = (v: string) => (v === '' ? null : v);

  function addEmail() {
    const email = newEmail.trim();
    if (!email) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setEmailError('Email không hợp lệ');
    if (s.notifyEmails.includes(email)) return setEmailError('Email đã có trong danh sách');
    set('notifyEmails', [...s.notifyEmails, email]);
    setNewEmail('');
    setEmailError(undefined);
  }

  function setFee(key: (typeof FEE_KEYS)[number], field: 'label' | 'document', value: string) {
    set('feeLabels', { ...s.feeLabels, [key]: { ...s.feeLabels[key], [field]: value } });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveSettings(s);
      setMessage(res.ok ? { ok: true, text: 'Đã lưu cài đặt' } : { ok: false, text: res.error });
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Section title="Đại lý">
        <Input label="Tên đại lý" value={s.dealerName} onChange={(e) => set('dealerName', e.target.value)} />
        <Input label="Hotline" type="tel" value={s.hotline ?? ''} onChange={(e) => set('hotline', orNull(e.target.value))} />
        <Input label="Zalo" value={s.zalo ?? ''} onChange={(e) => set('zalo', orNull(e.target.value))} />
        <Input label="Địa chỉ" value={s.address ?? ''} onChange={(e) => set('address', orNull(e.target.value))} />
        <ImageField label="Logo" url={s.logoUrl} folder="settings" onChange={(u) => set('logoUrl', u)} />
      </Section>

      <Section title="Banner trang chủ">
        <ImageField label="Ảnh banner" url={s.bannerImageUrl} folder="settings" onChange={(u) => set('bannerImageUrl', u)} />
        <Input label="Tiêu đề banner" value={s.bannerTitle ?? ''} onChange={(e) => set('bannerTitle', orNull(e.target.value))} />
        <Input label="Phụ đề banner" value={s.bannerSubtitle ?? ''} onChange={(e) => set('bannerSubtitle', orNull(e.target.value))} />
      </Section>

      <Section title="Thông báo">
        <p className="text-sm text-gray-600">Email nhận thông báo khi có khách mới gửi yêu cầu.</p>
        <ul className="flex flex-col gap-2">
          {s.notifyEmails.map((email) => (
            <li key={email} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-1">
              <span className="truncate text-gray-900">{email}</span>
              <Button variant="ghost" aria-label={`Xóa ${email}`} onClick={() => set('notifyEmails', s.notifyEmails.filter((e) => e !== email))}>
                Xóa
              </Button>
            </li>
          ))}
          {s.notifyEmails.length === 0 && <li className="text-sm text-gray-500">Chưa có email nào.</li>}
        </ul>
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <Input
              label="Thêm email"
              type="email"
              value={newEmail}
              error={emailError}
              onChange={(e) => {
                setNewEmail(e.target.value);
                setEmailError(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addEmail();
                }
              }}
            />
          </div>
          <Button variant="secondary" className="mt-6" onClick={addEmail}>
            Thêm
          </Button>
        </div>
      </Section>

      <Section title="Mẫu báo giá">
        <Input label="Tiêu đề" value={s.quoteTitle} onChange={(e) => set('quoteTitle', e.target.value)} />
        <Input label="Lời chào" value={s.quoteGreeting} onChange={(e) => set('quoteGreeting', e.target.value)} />
        <Input
          label="Hiệu lực (ngày)"
          type="number"
          inputMode="numeric"
          min={1}
          max={90}
          value={Number.isNaN(s.quoteValidityDays) ? '' : s.quoteValidityDays}
          onChange={(e) => set('quoteValidityDays', e.target.value === '' ? NaN : Number(e.target.value))}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="quoteFooterNote" className="text-sm font-medium text-gray-800">
            Ghi chú cuối báo giá
          </label>
          <textarea
            id="quoteFooterNote"
            rows={3}
            value={s.quoteFooterNote ?? ''}
            onChange={(e) => set('quoteFooterNote', orNull(e.target.value))}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30"
          />
        </div>
        <MoneyInput label="Phí dịch vụ đăng ký (VND)" value={s.registrationServiceFee} onChange={(v) => set('registrationServiceFee', v ?? 0)} />
        <PercentInput label="Tỷ lệ bảo hiểm vật chất" value={s.physicalInsuranceRate} onChange={(r) => set('physicalInsuranceRate', r)} />
      </Section>

      <Section title="Nhãn & chứng từ từng dòng phí">
        <div className="flex flex-col gap-4">
          {FEE_KEYS.map((key, i) => (
            <div key={key} className="grid grid-cols-1 gap-2 border-b border-gray-100 pb-4 last:border-0 last:pb-0 sm:grid-cols-2">
              <Input label={`Dòng ${i + 1}: tên`} value={s.feeLabels[key].label} onChange={(e) => setFee(key, 'label', e.target.value)} />
              <Input label={`Dòng ${i + 1}: chứng từ`} value={s.feeLabels[key].document} onChange={(e) => setFee(key, 'document', e.target.value)} />
            </div>
          ))}
        </div>
      </Section>

      <div className="sticky bottom-20 z-10 flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 md:bottom-4">
        {message && (
          <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
            {message.text}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? 'Đang lưu…' : 'Lưu'}
        </Button>
      </div>
    </form>
  );
}
