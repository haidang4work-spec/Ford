import { notFound } from 'next/navigation';
import { QuoteDocument } from '@/components/quote/QuoteDocument';
import { LONG_SNAPSHOT, SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';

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
      <QuoteDocument snapshot={snapshot} />
    </div>
  );
}
