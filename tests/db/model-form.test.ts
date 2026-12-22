import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { describe, expect, test } from 'vitest';
import { toModelForm, toSavePayload } from '@/lib/model-form';
import { modelFormSchema, type ModelForm } from '@/lib/model-schema';
import { asOwner, asUser, createStaff, insertCategory, q, rows, withClient } from './helpers';

// Hợp đồng giữa form quản trị (Task 12) và admin_save_model: payload do toSavePayload dựng,
// gọi với quyền quản trị (RLS), đọc lại bằng toModelForm như getModelForEdit.

const save = async (c: Client, form: ModelForm) =>
  q<string>(c, 'select admin_save_model($1)', [JSON.stringify(toSavePayload(modelFormSchema.parse(form)))]);

async function load(c: Client, id: string) {
  const [model] = await rows(c, 'select * from models where id = $1', [id]);
  return toModelForm({
    model,
    variants: await rows(c, 'select * from variants where model_id = $1 order by sort_order', [id]),
    colors: await rows(c, 'select * from colors where model_id = $1 order by sort_order', [id]),
    images: await rows(c, 'select * from model_images where model_id = $1 order by sort_order', [id]),
    giftIds: (await rows<{ gift_item_id: string }>(c, 'select gift_item_id from gift_item_models where model_id = $1', [id])).map(
      (g) => g.gift_item_id,
    ),
  });
}

async function setup(c: Client) {
  const admin = await createStaff(c, 'admin');
  const category = await insertCategory(c);
  const gift = await q<string>(c, "insert into gift_items (name, kind) values ('Phim cách nhiệt', 'accessory') returning id");
  await asUser(c, admin);
  return { admin, category, gift };
}

function newForm(category: string, gift: string): ModelForm {
  const xls = randomUUID();
  const wt = randomUUID();
  const white = randomUUID();
  return {
    id: null,
    slug: 'ranger-test',
    name: 'Ranger Test',
    tagline: 'Vua bán tải',
    bodyType: 'pickup',
    fuel: 'diesel',
    seats: 5,
    categoryId: category,
    description: 'Mô tả',
    highlights: [{ title: 'Mạnh mẽ', text: 'Bi-Turbo' }],
    specs: [{ group: 'Động cơ', label: 'Công suất', values: { [xls]: '170 hp', [wt]: '210 hp' } }],
    publicPromotions: ['Tặng phụ kiện'],
    heroImageUrl: 'https://x/hero.webp',
    published: true,
    variants: [
      { id: null, tempId: xls, name: 'XLS', listPrice: 707_000_000, lptbBasePrice: 707_000_000, defaultDiscount: 10_000_000, published: true },
      { id: null, tempId: wt, name: 'Wildtrak', listPrice: 979_000_000, lptbBasePrice: 900_000_000, defaultDiscount: 0, published: false },
    ],
    colors: [{ id: null, tempId: white, name: 'Trắng', hex: '#ffffff', imageUrl: null }],
    images: [
      { id: null, url: 'https://x/a.webp', colorRef: white },
      { id: null, url: 'https://x/b.webp', colorRef: null },
    ],
    giftIds: [gift],
  };
}

describe('form xe ↔ admin_save_model', () => {
  test('tạo mới rồi đọc lại khớp form; khóa thông số đổi sang id thật', () =>
    withClient(async (c) => {
      const { category, gift } = await setup(c);
      const form = newForm(category, gift);
      const id = await save(c, form);
      const { form: saved, review } = await load(c, id);

      const [xls, wt] = saved.variants;
      const [white] = saved.colors;
      expect(saved).toEqual({
        ...form,
        id,
        specs: [{ group: 'Động cơ', label: 'Công suất', values: { [xls.id!]: '170 hp', [wt.id!]: '210 hp' } }],
        variants: form.variants.map((v, i) => ({ ...v, id: saved.variants[i].id, tempId: saved.variants[i].id })),
        colors: [{ ...form.colors[0], id: white.id, tempId: white.id }],
        images: [
          { id: saved.images[0].id, url: 'https://x/a.webp', colorRef: white.id },
          { id: saved.images[1].id, url: 'https://x/b.webp', colorRef: null },
        ],
      });
      expect(review).toEqual({ model: false, variantIds: [] });
    }));

  test('lưu lần 2: thêm/xóa phiên bản, bỏ khóa thông số cũ, giữ sort_order, xóa cờ cần kiểm tra', () =>
    withClient(async (c) => {
      const { admin, category, gift } = await setup(c);
      const id = await save(c, newForm(category, gift));
      await asOwner(c);
      await c.query('update models set needs_review = true, sort_order = 42 where id = $1', [id]);
      await c.query('update variants set needs_review = true where model_id = $1', [id]);
      await asUser(c, admin);

      const before = await load(c, id);
      expect(before.review.model).toBe(true);
      expect(before.review.variantIds).toHaveLength(2);

      const [xls, wt] = before.form.variants;
      const newTemp = randomUUID();
      const edited: ModelForm = {
        ...before.form,
        variants: [xls, { id: null, tempId: newTemp, name: 'Raptor', listPrice: 1_299_000_000, lptbBasePrice: 1_299_000_000, defaultDiscount: 0, published: true }],
        // Còn khóa của Wildtrak (đã xóa) trong values: phải bị bỏ khi lưu.
        specs: [{ ...before.form.specs[0], values: { ...before.form.specs[0].values, [newTemp]: '292 hp' } }],
        colors: [],
        images: before.form.images.map((img) => ({ ...img, colorRef: null })),
      };
      expect(await save(c, edited)).toBe(id);

      const after = await load(c, id);
      const raptor = after.form.variants[1];
      expect(after.form.variants.map((v) => v.name)).toEqual(['XLS', 'Raptor']);
      expect(after.form.specs[0].values).toEqual({ [xls.id!]: '170 hp', [raptor.id!]: '292 hp' });
      expect(after.form.specs[0].values).not.toHaveProperty(wt.id!);
      expect(after.form.colors).toEqual([]);
      expect(after.review).toEqual({ model: false, variantIds: [] });
      expect(await q<number>(c, 'select sort_order from models where id = $1', [id])).toBe(42);
    }));

  test('slug trùng trả lỗi 23505 có tên ràng buộc slug', () =>
    withClient(async (c) => {
      const { category, gift } = await setup(c);
      await save(c, newForm(category, gift));
      await c.query('savepoint dup');
      const err = await save(c, newForm(category, gift)).catch((e: { code?: string; message?: string }) => e);
      await c.query('rollback to savepoint dup');
      expect(err).toMatchObject({ code: '23505' });
      expect((err as { message: string }).message).toContain('slug');
    }));
});
