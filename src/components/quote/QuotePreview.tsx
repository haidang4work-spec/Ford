'use client';

import { useEffect, useRef, useState } from 'react';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { QuoteDocument } from './QuoteDocument';

const DOC_WIDTH = 800;

export function QuotePreview({
  snapshot,
  captureRef,
}: {
  snapshot: QuoteSnapshot;
  captureRef: React.Ref<HTMLDivElement>;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [docHeight, setDocHeight] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    const measure = () => {
      setScale(Math.min(1, box.clientWidth / DOC_WIDTH));
      setDocHeight(inner.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <div ref={boxRef} style={{ width: '100%' }}>
        <div style={{ height: docHeight * scale, overflow: 'hidden' }}>
          <div
            ref={innerRef}
            style={{
              width: DOC_WIDTH,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            <QuoteDocument snapshot={snapshot} />
          </div>
        </div>
      </div>
      <div
        aria-hidden
        style={{
          position: 'fixed',
          left: -10000,
          top: 0,
          pointerEvents: 'none',
        }}
      >
        <div ref={captureRef} data-testid="quote-capture" style={{ width: DOC_WIDTH }}>
          <QuoteDocument snapshot={snapshot} />
        </div>
      </div>
    </>
  );
}
