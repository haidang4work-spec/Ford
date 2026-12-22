'use client';

import { useState } from 'react';
import { buttonClass } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/Input';
import { callAction } from '@/lib/call-action';
import { LEAD_NEED_LABELS, LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from '@/lib/lead-labels';
import { timeAgoVi, type LeadRow } from '@/lib/lead-filters';
import { telLink, zaloLink } from '@/lib/phone';
import { updateLead } from './actions';

type Saving = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved' } | { kind: 'error'; message: string };

/** Một khách dạng thẻ: liên hệ nhanh, đổi trạng thái và ghi chú nội bộ tại chỗ. */
export function LeadCard({ lead }: { lead: LeadRow }) {
  const [status, setStatus] = useState<LeadStatus>(lead.status);
  const [savedNote, setSavedNote] = useState(lead.internalNote ?? '');
  const [note, setNote] = useState(lead.internalNote ?? '');
  const [state, setState] = useState<Saving>({ kind: 'idle' });

  async function changeStatus(next: LeadStatus) {
    const previous = status;
    setStatus(next);
    setState({ kind: 'saving' });
    const res = await callAction(() => updateLead(lead.id, { status: next }));
    if (res.ok) setState({ kind: 'saved' });
    else {
      setStatus(previous);
      setState({ kind: 'error', message: res.error });
    }
  }

  async function saveNote() {
    if (note.trim() === savedNote.trim()) return;
    setState({ kind: 'saving' });
    const res = await callAction(() => updateLead(lead.id, { internalNote: note }));
    if (res.ok) {
      setSavedNote(note.trim());
      setState({ kind: 'saved' });
    } else setState({ kind: 'error', message: res.error });
  }

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-gray-900">{lead.fullName}</h2>
        <span className="shrink-0 text-sm text-gray-500">{timeAgoVi(lead.createdAt, new Date())}</span>
      </div>
      <p className="font-semibold text-ford">{lead.phone}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-gray-500">Xe</dt>
        <dd className="text-gray-900">{lead.modelName ?? '—'}</dd>
        <dt className="text-gray-500">Khu vực</dt>
        <dd className="text-gray-900">{lead.regionName ?? '—'}</dd>
        <dt className="text-gray-500">Nhu cầu</dt>
        <dd className="text-gray-900">{LEAD_NEED_LABELS[lead.need]}</dd>
      </dl>
      {lead.note && <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-800">{lead.note}</p>}

      <div className="grid grid-cols-3 gap-2">
        <a href={telLink(lead.phone)} className={buttonClass('secondary', 'px-2')}>
          Gọi
        </a>
        <a href={zaloLink(lead.phone)} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'px-2')}>
          Zalo
        </a>
        <a href={`/admin/bao-gia/moi?lead=${lead.id}`} className={buttonClass('primary', 'px-2')}>
          Tạo báo giá
        </a>
      </div>

      <Select
        label="Trạng thái"
        id={`status-${lead.id}`}
        value={status}
        onChange={(e) => void changeStatus(e.target.value as LeadStatus)}
      >
        {LEAD_STATUSES.map((s) => (
          <option key={s} value={s}>
            {LEAD_STATUS_LABELS[s]}
          </option>
        ))}
      </Select>
      <TextArea
        label="Ghi chú nội bộ"
        id={`note-${lead.id}`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => void saveNote()}
      />
      <p role="status" aria-live="polite" className={`min-h-5 text-sm ${state.kind === 'error' ? 'text-red-600' : 'text-gray-500'}`}>
        {state.kind === 'saving' && 'Đang lưu…'}
        {state.kind === 'saved' && 'Đã lưu'}
        {state.kind === 'error' && state.message}
      </p>
    </article>
  );
}
