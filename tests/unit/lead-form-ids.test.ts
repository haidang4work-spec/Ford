import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import type { LeadFormOptions } from '@/lib/data/public';

vi.mock('@/app/actions/lead', () => ({ submitLead: vi.fn() }));

const { LeadForm } = await import('@/app/(site)/_components/LeadForm');

const options: LeadFormOptions = {
  models: [{ id: 'm1', name: 'Mustang Mach-E' }],
  variants: [{ id: 'v1', modelId: 'm1', name: 'Premium' }],
  regions: [{ id: 'r1', name: 'TP. Hồ Chí Minh' }],
};

test('trang xe có hai form Nhận báo giá: không trùng id, nhãn nào cũng trỏ đúng ô của form mình', () => {
  // Như /xe/[slug]: form trong trang (điền sẵn xe) và form trong hộp thoại của nút nổi.
  const html = renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement('div', { id: 'trong-trang' }, createElement(LeadForm, { options, zalo: null, defaultModelId: 'm1' })),
      createElement('div', { id: 'hop-thoai' }, createElement(LeadForm, { options, zalo: null })),
    ),
  );
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size).toBe(ids.length);

  const labels = [...html.matchAll(/<label for="([^"]+)"[^>]*>([^<]*)</g)].map((m) => ({ for: m[1], text: m[2] }));
  // Mỗi form: họ tên, SĐT, nhu cầu, dòng xe, phiên bản (form điền sẵn xe), khu vực, ghi chú.
  expect(labels.map((l) => l.text)).toEqual([
    'Họ tên',
    'Số điện thoại',
    'Anh/chị cần',
    'Dòng xe quan tâm',
    'Phiên bản',
    'Khu vực đăng ký xe',
    'Ghi chú (không bắt buộc)',
    'Họ tên',
    'Số điện thoại',
    'Anh/chị cần',
    'Dòng xe quan tâm',
    'Khu vực đăng ký xe',
    'Ghi chú (không bắt buộc)',
  ]);
  for (const l of labels) expect(ids.filter((id) => id === l.for)).toHaveLength(1);
  // Nhãn của form trong trang trỏ vào ô nằm trong form trong trang.
  const [inPage, inDialog] = html.split('<div id="hop-thoai">');
  expect(inPage).toContain(`id="${labels[0].for}"`);
  expect(inDialog).toContain(`id="${labels[7].for}"`);
  expect(labels[0].for).not.toBe(labels[7].for);
});
