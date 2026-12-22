'use client';

import { useRef, useState, useTransition } from 'react';
import { ExportBar } from '@/components/quote/ExportBar';
import { QuotePreview } from '@/components/quote/QuotePreview';
import { Button, LinkButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { callAction } from '@/lib/call-action';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { deleteQuote } from '../actions';

export function QuoteView({ id, snapshot, canDelete }: { id: string; snapshot: QuoteSnapshot; canDelete: boolean }) {
  const captureRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  function remove() {
    setError(null);
    startDelete(async () => {
      // Thành công thì action redirect về danh sách (callAction ném tiếp lỗi điều hướng cho router).
      const res = await callAction(() => deleteQuote(id));
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <LinkButton href={`/admin/bao-gia/${id}/sua`} variant="secondary">
          Sửa
        </LinkButton>
        <LinkButton href={`/admin/bao-gia/moi?from=${id}`} variant="secondary">
          Nhân bản
        </LinkButton>
        {canDelete && (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Xóa
          </Button>
        )}
      </div>
      <ExportBar snapshot={snapshot} captureRef={captureRef} />
      <QuotePreview snapshot={snapshot} captureRef={captureRef} />

      <Dialog open={confirming} onClose={() => !deleting && setConfirming(false)} title="Xóa báo giá này?">
        <p className="text-gray-700">Số báo giá sẽ không được dùng lại. Bản đã gửi cho khách vẫn giữ nguyên.</p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirming(false)} disabled={deleting}>
            Hủy
          </Button>
          <Button variant="danger" onClick={remove} disabled={deleting}>
            {deleting ? 'Đang xóa…' : 'Xóa báo giá'}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
