import type { Metadata } from 'next';
import {
  collectPromotions,
  filterModels,
  getPublicSettingsSafe,
  getPublishedModels,
  parseBodyFilter,
} from '@/lib/data/public';
import { FeaturedPromotions } from './_components/FeaturedPromotions';
import { ModelCard } from './_components/ModelCard';
import { ModelFilterChips } from './_components/ModelFilterChips';
import { ModelImage } from './_components/ModelImage';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettingsSafe();
  return {
    title: settings.dealerName,
    description: 'Xem các dòng xe Ford, phiên bản, giá niêm yết và nhận báo giá nhanh từ tư vấn bán hàng.',
  };
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ loai?: string | string[] }> }) {
  const { loai } = await searchParams;
  const filter = parseBodyFilter(loai);
  const [settings, models] = await Promise.all([getPublicSettingsSafe(), getPublishedModels()]);
  const shown = filterModels(models, filter);
  const promoted = collectPromotions(models);

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-ford text-white">
        {settings.bannerImageUrl ? (
          <div className="absolute inset-0 -z-10 opacity-40">
            <ModelImage src={settings.bannerImageUrl} alt="" priority sizes="100vw" />
          </div>
        ) : null}
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-16">
          <h1 className="text-2xl font-extrabold sm:text-4xl">{settings.bannerTitle ?? 'Xe Ford chính hãng'}</h1>
          <p className="mt-2 max-w-xl text-base text-blue-100">
            {settings.bannerSubtitle ?? 'Xem xe, so sánh phiên bản và nhận báo giá nhanh từ tư vấn bán hàng.'}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <h2 className="text-xl font-bold text-gray-900">Các dòng xe</h2>
        <ModelFilterChips active={filter} />
        {shown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-gray-600">
            Chưa có dòng xe nào trong mục này.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((m) => (
              <li key={m.id} className="flex">
                <div className="flex w-full flex-col [&>a]:flex-1">
                  <ModelCard model={m} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <FeaturedPromotions models={promoted} />
    </main>
  );
}
