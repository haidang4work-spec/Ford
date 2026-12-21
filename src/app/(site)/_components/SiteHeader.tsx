import Link from 'next/link';
import type { PublicSettings } from '@/lib/data/public';

export function SiteHeader({ settings }: { settings: PublicSettings }) {
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
      <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex min-h-11 items-center gap-2 font-bold text-ford">
          {settings.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo do quản trị tải lên, kích thước nhỏ
            <img src={settings.logoUrl} alt="" className="h-8 w-auto" />
          ) : null}
          <span className="text-base sm:text-lg">{settings.dealerName}</span>
        </Link>
      </div>
    </header>
  );
}
