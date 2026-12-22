'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, TextArea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { setBusyKey } from '@/lib/busy-keys';
import { callAction } from '@/lib/call-action';
import type { ModelEditData, ModelFormOptions } from '@/lib/data/admin';
import { dropMissingColorRefs } from '@/lib/model-form';
import { BODY_TYPES, BODY_TYPE_LABELS, FUELS, FUEL_LABELS, type ModelForm } from '@/lib/model-schema';
import { slugify } from '@/lib/text';
import { deleteModel, saveModel } from '../actions';
import { ColorsEditor } from './ColorsEditor';
import { HighlightsEditor } from './HighlightsEditor';
import { ImageField, ImagesEditor } from './ImagesEditor';
import { PromotionsEditor } from './PromotionsEditor';
import { SpecsEditor } from './SpecsEditor';
import { VariantsEditor } from './VariantsEditor';

interface Props {
  data: ModelEditData;
  options: ModelFormOptions;
  /** Vừa tạo xe mới và chuyển sang trang sửa: hiện "Đã lưu". */
  justSaved?: boolean;
}

/**
 * Trang sửa xe. Form được `key` theo `data.version` (updated_at): lưu xong, trang nạp lại từ
 * máy chủ thì form dựng lại từ dữ liệu mới (id thật, cờ kiểm tra đã xóa), không giữ hàng id:null.
 * Thông báo "Đã lưu" và khối nào đang mở nằm ở đây để không mất khi form dựng lại.
 */
export function ModelEditor({ data, options, justSaved = false }: Props) {
  const [notice, setNotice] = useState<string | null>(justSaved ? 'Đã lưu' : null);
  const [openSections, setOpenSections] = useState<ReadonlySet<string>>(() => new Set([GENERAL]));
  const sections: SectionState = {
    isOpen: (title) => openSections.has(title),
    toggle: (title, open) =>
      setOpenSections((cur) => {
        if (cur.has(title) === open) return cur;
        const next = new Set(cur);
        if (open) next.add(title);
        else next.delete(title);
        return next;
      }),
  };
  return <ModelFormBody key={data.version} data={data} options={options} notice={notice} onNotice={setNotice} sections={sections} />;
}

const GENERAL = 'Thông tin chung';

interface SectionState {
  isOpen: (title: string) => boolean;
  toggle: (title: string, open: boolean) => void;
}

function Section({ title, state, children }: { title: string; state: SectionState; children: ReactNode }) {
  return (
    <details
      open={state.isOpen(title)}
      onToggle={(e) => state.toggle(title, e.currentTarget.open)}
      className="group rounded-xl border border-gray-200 bg-white"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-lg font-semibold text-gray-900 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span aria-hidden="true" className="text-gray-500 transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-gray-200 p-4">{children}</div>
    </details>
  );
}

type ListKey = 'variants' | 'colors' | 'images' | 'highlights' | 'specs' | 'publicPromotions';

interface BodyProps {
  data: ModelEditData;
  options: ModelFormOptions;
  notice: string | null;
  onNotice: (notice: string | null) => void;
  sections: SectionState;
}

function ModelFormBody({ data, options, notice, onNotice, sections }: BodyProps) {
  const { form: initial, review } = data;
  const router = useRouter();
  const [form, setForm] = useState<ModelForm>(initial);
  // Slug theo tên cho tới khi sửa tay; xe đã có coi như đã sửa. Chỉ là trạng thái cục bộ.
  const [slugEdited, setSlugEdited] = useState(initial.id !== null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  // Lưu xong thì khóa form tới khi trang dựng lại từ máy chủ (tránh lưu lần 2 với hàng id:null).
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const locked = saving || saved || deleting;
  // Ô tải ảnh đang bận (ảnh đại diện, ảnh màu, thư viện). Lưu lúc này sẽ mất ảnh đang tải: khóa nút Lưu.
  const [uploads, setUploads] = useState<ReadonlySet<string>>(() => new Set());
  const uploading = uploads.size > 0;
  const trackUpload = (key: string, busy: boolean) => setUploads((cur) => setBusyKey(cur, key, busy));

  const reviewIds = useMemo(() => new Set(review.variantIds), [review.variantIds]);
  const needsReview = review.model || review.variantIds.length > 0;
  // Quà đang dùng + quà đã ngừng nhưng xe vẫn đang chọn (tính theo lúc mở form để bỏ tick không làm mất dòng).
  const gifts = options.gifts.filter((g) => g.active || initial.giftIds.includes(g.id));

  function edit(update: (f: ModelForm) => ModelForm) {
    setForm(update);
    setError(null);
    onNotice(null);
  }
  const set = <K extends keyof ModelForm>(key: K, value: ModelForm[K]) => edit((f) => ({ ...f, [key]: value }));
  const list =
    <K extends ListKey>(key: K) =>
    (update: (current: ModelForm[K]) => ModelForm[K]) =>
      edit((f) => ({ ...f, [key]: update(f[key]) }));
  const setColors = (update: (current: ModelForm['colors']) => ModelForm['colors']) =>
    edit((f) => {
      const colors = update(f.colors);
      return { ...f, colors, images: dropMissingColorRefs(f.images, colors) };
    });

  function setName(name: string) {
    edit((f) => ({ ...f, name, slug: slugEdited ? f.slug : slugify(name) }));
  }
  function setSlug(slug: string) {
    setSlugEdited(slug !== ''); // xóa trắng thì slug lại theo tên
    set('slug', slug);
  }

  function save() {
    if (locked || uploading) return;
    startSave(async () => {
      const res = await callAction(() => saveModel(form));
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSaved(true);
      onNotice('Đã lưu');
      if (form.id === null) router.replace(`/admin/xe/${res.data.id}?da-luu=1`);
      else router.refresh();
    });
  }

  function remove() {
    if (!form.id || deleting) return;
    const id = form.id;
    setDeleteError(null);
    startDelete(async () => {
      // Thành công thì action redirect về /admin/xe (callAction ném tiếp lỗi điều hướng cho router).
      const res = await callAction(() => deleteModel(id));
      if (!res.ok) setDeleteError(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">{initial.id ? initial.name : 'Thêm xe'}</h1>
          {needsReview && <Badge tone="amber">Cần kiểm tra</Badge>}
        </div>
        {needsReview && <p className="text-sm text-amber-800">Lưu sẽ xác nhận đã kiểm tra giá</p>}
      </div>

      <fieldset disabled={locked} className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">Thông tin xe</legend>

        <Section title={GENERAL} state={sections}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input id="model-name" label="Tên xe" value={form.name} onChange={(e) => setName(e.target.value)} />
            <Input
              id="model-slug"
              label="Đường dẫn"
              hint={`Trang xe: /xe/${form.slug || '…'}`}
              autoCapitalize="none"
              spellCheck={false}
              value={form.slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <Input
              id="model-tagline"
              label="Khẩu hiệu"
              value={form.tagline ?? ''}
              onChange={(e) => set('tagline', e.target.value === '' ? null : e.target.value)}
            />
            <Select
              id="model-category"
              label="Nhóm phí"
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
            >
              <option value="">Chọn nhóm phí</option>
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              id="model-body"
              label="Kiểu xe"
              value={form.bodyType}
              onChange={(e) => set('bodyType', e.target.value as ModelForm['bodyType'])}
            >
              {BODY_TYPES.map((b) => (
                <option key={b} value={b}>
                  {BODY_TYPE_LABELS[b]}
                </option>
              ))}
            </Select>
            <Select id="model-fuel" label="Nhiên liệu" value={form.fuel} onChange={(e) => set('fuel', e.target.value as ModelForm['fuel'])}>
              {FUELS.map((f) => (
                <option key={f} value={f}>
                  {FUEL_LABELS[f]}
                </option>
              ))}
            </Select>
            <Input
              id="model-seats"
              label="Số chỗ"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={form.seats ?? ''}
              onChange={(e) => set('seats', e.target.value === '' ? null : Number(e.target.value))}
            />
          </div>
          {options.categories.length === 0 && (
            <p className="text-sm text-amber-800">Chưa có nhóm phí nào. Thêm ở mục Phí lăn bánh trước.</p>
          )}
          <TextArea
            id="model-description"
            label="Mô tả"
            rows={4}
            value={form.description ?? ''}
            onChange={(e) => set('description', e.target.value === '' ? null : e.target.value)}
          />
          <ImageField
            label="Ảnh đại diện"
            url={form.heroImageUrl}
            onChange={(url) => set('heroImageUrl', url)}
            onBusyChange={(busy) => trackUpload('hero', busy)}
          />
          <label className="flex min-h-11 items-center gap-2 text-base text-gray-900">
            <input type="checkbox" className="size-5" checked={form.published} onChange={(e) => set('published', e.target.checked)} />
            Hiển thị trên trang web
          </label>
        </Section>

        <Section title="Phiên bản & giá" state={sections}>
          <VariantsEditor variants={form.variants} reviewIds={reviewIds} onChange={list('variants')} />
        </Section>

        <Section title="Màu" state={sections}>
          <ColorsEditor colors={form.colors} onChange={setColors} onUploadBusy={trackUpload} />
        </Section>

        <Section title="Ảnh" state={sections}>
          <ImagesEditor
            images={form.images}
            colors={form.colors}
            onChange={list('images')}
            onUploadBusy={(busy) => trackUpload('gallery', busy)}
          />
        </Section>

        <Section title="Điểm nổi bật" state={sections}>
          <HighlightsEditor highlights={form.highlights} onChange={list('highlights')} />
        </Section>

        <Section title="Thông số" state={sections}>
          <SpecsEditor specs={form.specs} variants={form.variants} onChange={list('specs')} />
        </Section>

        <Section title="Khuyến mãi hiển thị" state={sections}>
          <PromotionsEditor promotions={form.publicPromotions} onChange={list('publicPromotions')} />
        </Section>

        <Section title="Quà tặng mặc định" state={sections}>
          <p className="text-sm text-gray-600">Tự điền vào báo giá mới của dòng xe này.</p>
          {gifts.length === 0 ? (
            <p className="text-sm text-gray-500">Chưa có quà tặng nào. Thêm ở mục Quà tặng.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {gifts.map((g) => (
                <li key={g.id}>
                  <label className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 text-base text-gray-900">
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={form.giftIds.includes(g.id)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        edit((f) => ({
                          ...f,
                          giftIds: checked ? [...f.giftIds.filter((x) => x !== g.id), g.id] : f.giftIds.filter((x) => x !== g.id),
                        }));
                      }}
                    />
                    <span>{g.name}</span>
                    <span className="text-sm text-gray-500">{g.kind === 'valued' ? 'Khuyến mãi có trị giá' : 'Phụ kiện tặng'}</span>
                    {!g.active && <Badge>Ngừng dùng</Badge>}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </fieldset>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm md:bottom-4">
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {!error && notice && (
          <p role="status" className="text-sm text-green-700">
            {notice}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button className="flex-1" onClick={save} disabled={locked || uploading}>
            {saving ? 'Đang lưu…' : 'Lưu'}
          </Button>
          {uploading && (
            <span role="status" className="text-sm text-gray-600">
              Đang tải ảnh…
            </span>
          )}
        </div>
      </div>

      {form.id && (
        <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-white p-4">
          <p className="text-sm text-gray-600">Xóa dòng xe cùng toàn bộ phiên bản, màu và ảnh.</p>
          <Button variant="danger" className="self-start" disabled={locked} onClick={() => setConfirmDelete(true)}>
            Xóa xe
          </Button>
        </div>
      )}

      <Dialog open={confirmDelete} onClose={() => !deleting && setConfirmDelete(false)} title="Xóa xe này?">
        <div className="flex flex-col gap-4">
          <p className="text-gray-700">Báo giá cũ vẫn giữ nguyên.</p>
          <p className="text-gray-700">
            Xóa xe thì các yêu cầu của khách đã chọn xe này sẽ mất thông tin xe. Nếu chỉ ngừng bán, nên ẩn khỏi trang web
            (bỏ chọn &quot;Hiển thị trên trang web&quot; rồi Lưu) thay vì xóa.
          </p>
          {deleteError && (
            <p role="alert" className="text-sm text-red-600">
              {deleteError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={deleting} onClick={() => setConfirmDelete(false)}>
              Hủy
            </Button>
            <Button variant="danger" disabled={deleting} onClick={remove}>
              {deleting ? 'Đang xóa…' : 'Xóa'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
