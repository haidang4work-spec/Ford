import { describe, expect, test } from 'vitest';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import { q, rows, withClient } from './helpers';

const count = (c: Parameters<typeof q>[0], from: string) => q<string>(c, `select count(*) from ${from}`).then(Number);

describe('seed.sql', () => {
  test('nơi đăng ký, nhóm phí, cài đặt, quà tặng', () =>
    withClient(async (c) => {
      expect(await count(c, 'regions')).toBe(34);
      expect(await count(c, 'regions where needs_review')).toBe(34);
      expect(await q(c, "select lptb_rate from regions where name='Hà Nội'")).toBe('0.1200');
      expect(await q(c, "select lptb_rate from regions where name='TP. Hồ Chí Minh'")).toBe('0.1000');
      expect(await q(c, "select lptb_rate from regions where name='Hà Tĩnh'")).toBe('0.1100');
      expect(await q(c, "select lptb_fixed_rate from vehicle_categories where name='Xe điện chạy pin'")).toBe('0.0000');
      expect(await q(c, "select civil_insurance_fee from vehicle_categories where name='Xe điện chạy pin'")).toBe('530700');
      expect(await count(c, 'vehicle_categories')).toBe(5);
      expect(await count(c, 'vehicle_categories where needs_review')).toBe(5);
      expect(await count(c, 'settings')).toBe(1);
      expect(await q<string>(c, "select fee_labels->'plate'->>'label' from settings")).toContain('Phí đăng ký biển số');
      expect(await q(c, 'select fee_labels from settings')).toEqual(DEFAULT_FEE_LABELS);
      expect(await count(c, 'gift_items')).toBe(6);
    }));

  test('dòng xe: Mach-E đúng giá, mọi dòng cần rà lại, specs tham chiếu đúng phiên bản', () =>
    withClient(async (c) => {
      expect(
        await q(c, "select list_price from variants v join models m on m.id = v.model_id where m.slug = 'mustang-mach-e'"),
      ).toBe('2599000000');
      expect(await count(c, 'models where not needs_review')).toBe(0);
      expect(await count(c, 'variants where not needs_review')).toBe(0);
      expect(await count(c, 'models where hero_image_url is not null')).toBe(0);
      const models = await rows<{ slug: string; highlights: unknown[]; specs: { values: Record<string, string> }[]; vids: string[] }>(
        c,
        `select m.slug, m.highlights, m.specs, array_agg(v.id::text) as vids
         from models m join variants v on v.model_id = m.id group by m.id`,
      );
      expect(models.length).toBeGreaterThanOrEqual(5);
      for (const m of models) {
        expect(m.highlights.length).toBeGreaterThanOrEqual(3);
        expect(m.specs.length).toBeGreaterThan(0);
        for (const spec of m.specs) for (const id of Object.keys(spec.values)) expect(m.vids).toContain(id);
      }
    }));

  test('quà tặng mặc định: 2 món sạc pin chỉ cho Mach-E, 4 món còn lại cho mọi dòng xe', () =>
    withClient(async (c) => {
      const models = await count(c, 'models');
      const links = await rows<{ name: string; n: string }>(
        c,
        `select g.name, count(gm.model_id) as n from gift_items g
         left join gift_item_models gm on gm.gift_item_id = g.id group by g.name`,
      );
      for (const l of links) {
        const onlyMach = l.name === 'Miễn phí 5 năm sạc pin' || l.name.startsWith('Bộ sạc');
        expect(Number(l.n)).toBe(onlyMach ? 1 : models);
      }
    }));
});
