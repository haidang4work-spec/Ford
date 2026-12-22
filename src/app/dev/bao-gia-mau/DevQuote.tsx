'use client';

import { useRef } from 'react';
import { ExportBar } from '@/components/quote/ExportBar';
import { QuoteDocument } from '@/components/quote/QuoteDocument';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';

export function DevQuote({ snapshot }: { snapshot: QuoteSnapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <ExportBar snapshot={snapshot} captureRef={ref} />
      </div>
      <QuoteDocument snapshot={snapshot} ref={ref} />
    </>
  );
}
