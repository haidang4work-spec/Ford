import type { PublicSettings } from '@/lib/data/public';
import { telLink, zaloLink } from '@/lib/phone';

const item =
  'flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold sm:flex-none sm:px-5';

export function FloatingContact({ settings }: { settings: Pick<PublicSettings, 'hotline' | 'zalo'> }) {
  return (
    <nav
      aria-label="Liên hệ nhanh"
      className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-gray-200 bg-white/95 p-2 backdrop-blur sm:inset-x-auto sm:right-4 sm:bottom-4 sm:rounded-xl sm:border sm:shadow-lg"
    >
      {settings.hotline ? (
        <a href={telLink(settings.hotline)} className={`${item} bg-green-600 text-white`}>
          Gọi
        </a>
      ) : null}
      {settings.zalo ? (
        <a href={zaloLink(settings.zalo)} target="_blank" rel="noopener noreferrer" className={`${item} bg-blue-500 text-white`}>
          Zalo
        </a>
      ) : null}
      <a href="#nhan-bao-gia" className={`${item} bg-ford text-white`}>
        Nhận báo giá
      </a>
    </nav>
  );
}
