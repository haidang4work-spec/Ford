'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Render with `key={url}` so a new URL resets the failed state. */
export function ImageWithFallback({
  url,
  alt,
  maxHeight,
  fallback = null,
}: {
  url: string | null;
  alt: string;
  maxHeight: number;
  fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = ref.current;
    // Lỗi xảy ra trước khi hydrate thì onError không bao giờ chạy.
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (!url || failed) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={url}
      alt={alt}
      crossOrigin="anonymous"
      style={{ maxWidth: '100%', maxHeight, objectFit: 'contain' }}
      onError={() => setFailed(true)}
    />
  );
}
