import type { PublicSettings } from '@/lib/data/public';
import { telLink } from '@/lib/phone';

export function SiteFooter({ settings }: { settings: PublicSettings }) {
  return (
    <footer className="mt-12 border-t border-gray-200 bg-gray-50 pb-24 sm:pb-8">
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-sm text-gray-600">
        <p className="text-base font-bold text-gray-900">{settings.dealerName}</p>
        {settings.address ? <p>{settings.address}</p> : null}
        {settings.hotline ? (
          <p>
            Hotline:{' '}
            <a href={telLink(settings.hotline)} className="font-semibold text-ford">
              {settings.hotline}
            </a>
          </p>
        ) : null}
        <p className="pt-2 text-gray-500">
          Website của tư vấn bán hàng / đại lý Ford, không phải website chính thức của Ford Việt Nam.
        </p>
      </div>
    </footer>
  );
}
