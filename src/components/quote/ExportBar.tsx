'use client';

import { useState, type RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import { pngToA4Pdf } from '@/lib/export/pdf';
import { renderQuotePng } from '@/lib/export/png';
import { shareOrDownload } from '@/lib/export/share';
import { quoteXlsxBlob } from '@/lib/export/xlsx';
import { quoteFileName } from '@/lib/quote/filename';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';

type Kind = 'share' | 'png' | 'pdf' | 'xlsx';

const BUTTONS: { kind: Kind; label: string }[] = [
  { kind: 'share', label: 'Gửi' },
  { kind: 'png', label: 'Tải ảnh' },
  { kind: 'pdf', label: 'Tải PDF' },
  { kind: 'xlsx', label: 'Tải Excel' },
];

const ERROR = 'Không tạo được file. Vui lòng thử lại.';

export function ExportBar({
  snapshot,
  captureRef,
}: {
  snapshot: QuoteSnapshot;
  captureRef: RefObject<HTMLDivElement | null>;
}) {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);

  async function png(): Promise<Blob> {
    const node = captureRef.current;
    if (!node) throw new Error('Chưa có mẫu báo giá để chụp');
    return renderQuotePng(node);
  }

  async function run(kind: Kind) {
    setBusy(kind);
    setNotice(null);
    try {
      if (kind === 'xlsx') {
        await shareOrDownload(await quoteXlsxBlob(snapshot), quoteFileName(snapshot, 'xlsx'), false);
      } else if (kind === 'pdf') {
        await shareOrDownload(await pngToA4Pdf(await png()), quoteFileName(snapshot, 'pdf'), false);
      } else {
        const result = await shareOrDownload(
          await png(),
          quoteFileName(snapshot, 'png'),
          kind === 'share',
        );
        if (kind === 'share' && result === 'downloaded') {
          setNotice({ error: false, text: 'Đã tải ảnh về máy' });
        }
      }
    } catch (e) {
      console.error(e);
      setNotice({ error: true, text: ERROR });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {BUTTONS.map(({ kind, label }) => (
          <Button
            key={kind}
            variant={kind === 'share' ? 'primary' : 'secondary'}
            disabled={busy !== null}
            onClick={() => run(kind)}
          >
            {busy === kind ? 'Đang tạo…' : label}
          </Button>
        ))}
      </div>
      {/* Vùng thông báo luôn có sẵn để trình đọc màn hình đọc khi nội dung đổi. */}
      <div role="status">
        {notice && !notice.error && <p className="mt-2 text-sm text-green-700">{notice.text}</p>}
      </div>
      <div role="alert">
        {notice?.error && <p className="mt-2 text-sm text-red-600">{notice.text}</p>}
      </div>
    </div>
  );
}
