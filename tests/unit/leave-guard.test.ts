import { describe, expect, test } from 'vitest';
import { isLeavingLinkClick, type LinkClick } from '@/components/ui/useLeaveGuard';

const HERE = 'https://ban-xe.example/admin/bao-gia/moi?lead=1';
const click = (patch: Partial<LinkClick> = {}): LinkClick => ({
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
  ...patch,
});
const link = (href: string, patch: { target?: string; download?: boolean } = {}) => ({
  href,
  target: patch.target ?? '',
  download: patch.download ?? false,
});

describe('isLeavingLinkClick', () => {
  test('link trong web sang trang khác: hỏi trước khi rời', () => {
    for (const href of [
      '/admin/bao-gia',
      'https://ban-xe.example/admin',
      '/admin/bao-gia/moi',
      '/admin/bao-gia/moi?lead=2',
      '/admin/bao-gia/moi?lead=1',
      '/admin/khach-hang#moi',
    ]) {
      expect(isLeavingLinkClick(click(), link(href), HERE), href).toBe(true);
    }
    expect(isLeavingLinkClick(click(), link('/admin', { target: '_self' }), HERE)).toBe(true);
  });

  test('bấm kèm phím, chuột giữa/phải, hoặc đã bị chặn: để trình duyệt tự xử lý', () => {
    for (const patch of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { button: 2 }, { defaultPrevented: true }]) {
      expect(isLeavingLinkClick(click(patch), link('/admin'), HERE), JSON.stringify(patch)).toBe(false);
    }
  });

  test('mở tab mới, tải file, nhảy tới mục trong trang, link ra ngoài hoặc tel/mailto: không hỏi', () => {
    expect(isLeavingLinkClick(click(), link('/admin', { target: '_blank' }), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('/admin', { target: 'khac' }), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('/bao-gia.pdf', { download: true }), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('#tong-tien'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('#'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('/admin/bao-gia/moi?lead=1#tong-tien'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('https://zalo.me/0912345678'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('http://ban-xe.example/admin'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('tel:0912345678'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('mailto:a@example.com'), HERE)).toBe(false);
    expect(isLeavingLinkClick(click(), link('javascript:void(0)'), HERE)).toBe(false);
  });
});
