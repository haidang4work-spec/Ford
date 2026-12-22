import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getLeadFormOptions,
  getPublicModel,
  getPublicSettingsSafe,
  getPublishedModels,
} from '@/lib/data/public';
import { formatVnd } from '@/lib/money';
import { telLink, zaloLink } from '@/lib/phone';
import { buttonClass } from '@/components/ui/Button';
import { Gallery } from '../../_components/Gallery';
import { Highlights } from '../../_components/Highlights';
import { Promotions } from '../../_components/Promotions';
import { SpecTable } from '../../_components/SpecTable';
import { LeadForm } from '../../_components/LeadForm';
import { VariantTable } from '../../_components/VariantTable';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

// Không có Supabase lúc build thì không dựng sẵn trang nào; trang được dựng khi có người truy cập đầu tiên rồi cache (ISR).
export async function generateStaticParams() {
  try {
    return (await getPublishedModels()).map((m) => ({ slug: m.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [model, settings] = await Promise.all([getPublicModel(slug), getPublicSettingsSafe()]);
  if (!model) return { title: 'Không tìm thấy xe' };
  const description = model.tagline ?? model.description ?? undefined;
  return {
    title: `${model.name} – ${settings.dealerName}`,
    description,
    openGraph: {
      title: `${model.name} – ${settings.dealerName}`,
      description,
      images: model.heroImageUrl ? [model.heroImageUrl] : undefined,
    },
  };
}

export default async function ModelPage({ params }: Props) {
  const { slug } = await params;
  const [model, settings, options] = await Promise.all([
    getPublicModel(slug),
    getPublicSettingsSafe(),
    getLeadFormOptions(),
  ]);
  if (!model) notFound();

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
      <nav aria-label="Đường dẫn" className="text-sm text-gray-600">
        <Link href="/" className="inline-flex min-h-11 items-center text-ford">
          ← Tất cả dòng xe
        </Link>
      </nav>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Gallery name={model.name} heroImageUrl={model.heroImageUrl} images={model.images} colors={model.colors} />
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">{model.name}</h1>
            {model.tagline ? <p className="mt-1 text-gray-600">{model.tagline}</p> : null}
          </div>
          <p className="text-lg font-bold text-ford">
            {model.minPrice !== null ? `Giá niêm yết từ ${formatVnd(model.minPrice)} đ` : 'Liên hệ để biết giá'}
          </p>
          {model.description ? <p className="text-gray-700">{model.description}</p> : null}
          <div className="flex flex-wrap gap-2">
            {settings.hotline ? (
              <a href={telLink(settings.hotline)} className={buttonClass('primary', 'flex-1')}>
                Gọi {settings.hotline}
              </a>
            ) : null}
            {settings.zalo ? (
              <a
                href={zaloLink(settings.zalo)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass('secondary', 'flex-1')}
              >
                Zalo
              </a>
            ) : null}
            <a href="#nhan-bao-gia" className={buttonClass('secondary', 'flex-1')}>
              Nhận báo giá
            </a>
          </div>
          <Promotions items={model.promotions} />
        </div>
      </div>

      <Highlights items={model.highlights} />
      <VariantTable variants={model.variants} />
      <SpecTable specs={model.specs} variants={model.variants} />

      <section id="nhan-bao-gia" aria-labelledby="nhan-bao-gia-title" className="mx-auto max-w-md scroll-mt-4 pb-16">
        <h2 id="nhan-bao-gia-title" className="mb-3 text-2xl font-bold text-gray-900">
          Nhận báo giá {model.name}
        </h2>
        <p className="mb-4 text-gray-600">Để lại thông tin, tư vấn viên sẽ gọi lại ngay.</p>
        <LeadForm options={options} zalo={settings.zalo} defaultModelId={model.id} />
      </section>
    </main>
  );
}
