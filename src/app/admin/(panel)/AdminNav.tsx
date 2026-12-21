'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { signOutAction } from '../actions';

interface Props {
  isAdmin: boolean;
  newLeads: number;
  userName: string;
}

interface Item {
  href: string;
  label: string;
  badge?: number;
}

const ADMIN_ONLY: Item[] = [
  { href: '/admin/xe', label: 'Xe' },
  { href: '/admin/qua-tang', label: 'Quà tặng' },
  { href: '/admin/phi', label: 'Phí lăn bánh' },
  { href: '/admin/cai-dat', label: 'Cài đặt' },
  { href: '/admin/tai-khoan', label: 'Tài khoản' },
];

function isActive(pathname: string, href: string): boolean {
  return href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(href + '/');
}

function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span
      aria-label={`${n} khách mới`}
      className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white"
    >
      {n > 99 ? '99+' : n}
    </span>
  );
}

export function AdminNav({ isAdmin, newLeads, userName }: Props) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const main: Item[] = [
    { href: '/admin', label: 'Tổng quan' },
    { href: '/admin/bao-gia', label: 'Báo giá' },
    { href: '/admin/khach-hang', label: 'Khách', badge: newLeads },
  ];
  const more: Item[] = [
    ...(isAdmin ? ADMIN_ONLY : []),
    { href: '/admin/ho-so', label: 'Hồ sơ' },
  ];
  const moreActive = more.some((i) => isActive(pathname, i.href));

  const linkClass = (active: boolean) =>
    `flex min-h-11 items-center rounded-lg px-3 font-medium ${
      active ? 'bg-ford text-white' : 'text-gray-800 hover:bg-gray-100'
    }`;

  return (
    <>
      {/* Thanh bên (≥ md) */}
      <aside className="hidden w-60 shrink-0 flex-col gap-1 border-r border-gray-200 bg-white p-3 md:flex md:sticky md:top-0 md:h-dvh">
        <p className="px-3 py-3 text-lg font-bold text-ford">Quản trị Ford</p>
        <nav aria-label="Menu chính" className="flex flex-1 flex-col gap-1">
          {[...main, ...more].map((i) => (
            <Link key={i.href} href={i.href} className={linkClass(isActive(pathname, i.href))}>
              {i.label}
              {i.badge !== undefined && <CountBadge n={i.badge} />}
            </Link>
          ))}
        </nav>
        <p className="truncate px-3 text-sm text-gray-500">{userName}</p>
        <form action={signOutAction}>
          <button type="submit" className="min-h-11 w-full rounded-lg px-3 text-left font-medium text-gray-800 hover:bg-gray-100">
            Đăng xuất
          </button>
        </form>
      </aside>

      {/* Thanh dưới (< md) */}
      <nav
        aria-label="Menu chính"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {main.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={`flex min-h-14 items-center justify-center text-sm font-medium ${
              isActive(pathname, i.href) ? 'text-ford' : 'text-gray-600'
            }`}
          >
            {i.label}
            {i.badge !== undefined && <CountBadge n={i.badge} />}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`min-h-14 text-sm font-medium ${moreActive ? 'text-ford' : 'text-gray-600'}`}
        >
          Thêm
        </button>
      </nav>

      <div className="md:hidden">
        <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title="Thêm" variant="sheet">
          <div className="flex flex-col gap-1">
            {more.map((i) => (
              <Link
                key={i.href}
                href={i.href}
                onClick={() => setMoreOpen(false)}
                className={linkClass(isActive(pathname, i.href))}
              >
                {i.label}
              </Link>
            ))}
            <form action={signOutAction}>
              <button type="submit" className="min-h-11 w-full rounded-lg px-3 text-left font-medium text-red-600 hover:bg-gray-100">
                Đăng xuất
              </button>
            </form>
          </div>
        </Dialog>
      </div>
    </>
  );
}
