import { notFound } from 'next/navigation';
import { LONG_SNAPSHOT, SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import { DevQuote } from './DevQuote';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mau?: string }>;
}) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { mau } = await searchParams;
  const snapshot = mau === 'dai' ? LONG_SNAPSHOT : SAMPLE_SNAPSHOT;
  return (
    <div style={{ padding: 16, overflowX: 'auto' }}>
      <DevQuote snapshot={snapshot} />
    </div>
  );
}
