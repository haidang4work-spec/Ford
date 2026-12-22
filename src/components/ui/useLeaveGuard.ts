'use client';

import { useCallback, useEffect, useRef } from 'react';

export interface LinkClick {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}

export interface LinkTarget {
  /** Địa chỉ đầy đủ của link (`a.href`). */
  href: string;
  target: string;
  download: boolean;
}

/**
 * Bấm link này có rời trang hiện tại sang một trang khác của chính web này không (để hỏi trước).
 * Không hỏi khi: bấm kèm phím hoặc không phải chuột trái, link mở tab mới, tải file, nhảy tới #mục
 * trong trang, tel:/mailto:, link ra web khác (trường hợp này trình duyệt tự hỏi qua beforeunload).
 */
export function isLeavingLinkClick(click: LinkClick, link: LinkTarget, current: string): boolean {
  if (click.defaultPrevented || click.button !== 0) return false;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if (link.download || (link.target !== '' && link.target.toLowerCase() !== '_self')) return false;
  let from: URL;
  let to: URL;
  try {
    from = new URL(current);
    to = new URL(link.href, from);
  } catch {
    return false;
  }
  if (to.origin !== from.origin) return false;
  const samePage = to.pathname === from.pathname && to.search === from.search;
  return !(samePage && to.href.includes('#'));
}

/** Khóa trong history.state đánh dấu mục giữ chỗ (xem useLeaveGuard). */
const SENTINEL_KEY = '__leaveGuard';
let sentinelSeq = 0;

/**
 * Cảnh báo khi rời trang lúc còn thay đổi chưa lưu (`dirty`): đóng hoặc tải lại tab (beforeunload),
 * bấm link trong web (`confirm(message)`), và nút Quay lại của trình duyệt (một mục lịch sử "giữ chỗ"
 * cùng địa chỉ được thêm vào; Quay lại ra khỏi mục đó thì hỏi, ở lại thì thêm lại mục giữ chỗ).
 *
 * Trả về `release()`: gọi khi đã lưu xong, ngay trước khi tự chuyển trang, để không bị hỏi. Trả true
 * nếu mục giữ chỗ đang ở đầu lịch sử: khi đó chuyển trang bằng `router.replace` (thay mục giữ chỗ)
 * để Quay lại từ trang mới không phải bấm hai lần.
 */
export function useLeaveGuard(dirty: boolean, message: string): () => boolean {
  /** Đang đứng ở mục giữ chỗ (mục đó ở đầu lịch sử). */
  const sentinel = useRef(false);
  /** Dấu của mục giữ chỗ đã thêm gần nhất. */
  const token = useRef<string | null>(null);
  const disarm = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!dirty) return;

    const pushSentinel = () => {
      token.current = `${Date.now()}-${++sentinelSeq}`;
      // Giữ state của Next.js (__NA…) để router coi đây là mục lịch sử của chính nó, cùng trang.
      window.history.pushState({ ...window.history.state, [SENTINEL_KEY]: token.current }, '', window.location.href);
      sentinel.current = true;
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      const link = { href: a.href, target: a.target, download: a.hasAttribute('download') };
      if (!isLeavingLinkClick(e, link, window.location.href)) return;
      if (window.confirm(message)) {
        // Rời trang: thôi hỏi, kể cả beforeunload khi link tải lại cả trang.
        stop();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    };
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as Record<string, unknown> | null;
      // Về lại mục giữ chỗ (ví dụ Quay lại từ một #mục trong trang): vẫn ở trang này.
      if (state?.[SENTINEL_KEY] === token.current) {
        sentinel.current = true;
        return;
      }
      const leftSentinel = sentinel.current;
      sentinel.current = false;
      // Nhảy tới #mục trong trang (mục lịch sử không do Next.js tạo, state null): không rời trang.
      if (!leftSentinel || state === null) return;
      // Vừa Quay lại từ mục giữ chỗ về mục thật của trang này: hỏi trước khi đi tiếp.
      if (window.confirm(message)) {
        stop();
        window.history.back();
      } else {
        pushSentinel();
      }
    };
    function stop() {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState);
      disarm.current = null;
    }

    if (!sentinel.current) pushSentinel();
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPopState);
    disarm.current = stop;
    return stop;
  }, [dirty, message]);

  return useCallback(() => {
    disarm.current?.();
    return sentinel.current;
  }, []);
}
