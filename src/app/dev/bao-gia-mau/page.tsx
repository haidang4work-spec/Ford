import { notFound } from 'next/navigation';
import { LONG_SNAPSHOT, SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import { DevPreview } from './DevPreview';
import { DevQuote } from './DevQuote';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mau?: string; 'xem-truoc'?: string }>;
}) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { mau, 'xem-truoc': preview } = await searchParams;
  const snapshot = mau === 'dai' ? LONG_SNAPSHOT : SAMPLE_SNAPSHOT;
  if (preview === '1') {
    return (
      <div style={{ padding: 16 }}>
        <DevPreview snapshot={snapshot} />
      </div>
    );
  }
  return (
    <div style={{ padding: 16, overflowX: 'auto' }}>
      <DevQuote snapshot={snapshot} />
    </div>
  );
}
