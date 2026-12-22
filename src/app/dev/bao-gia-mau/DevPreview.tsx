'use client';

import { useRef } from 'react';
import { ExportBar } from '@/components/quote/ExportBar';
import { QuotePreview } from '@/components/quote/QuotePreview';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';

/** Bản xem trước thu nhỏ như trên điện thoại; file xuất chụp từ bản đầy đủ nằm ngoài màn hình. */
export function DevPreview({ snapshot }: { snapshot: QuoteSnapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <ExportBar snapshot={snapshot} captureRef={ref} />
      </div>
      <QuotePreview snapshot={snapshot} captureRef={ref} />
    </>
  );
}
