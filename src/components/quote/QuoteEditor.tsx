'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useReducer, useRef, useState, useTransition, type ReactNode } from 'react';
import { saveQuote } from '@/app/admin/(panel)/bao-gia/actions';
import { Button } from '@/components/ui/Button';
import { Combobox } from '@/components/ui/Combobox';
import { Input } from '@/components/ui/Input';
import { MoneyInput, PercentInput } from '@/components/ui/MoneyInput';
import { Select } from '@/components/ui/Select';
import { useLeaveGuard } from '@/components/ui/useLeaveGuard';
import { callAction } from '@/lib/call-action';
import type { LeadOption } from '@/lib/data/admin';
import { formatVnd } from '@/lib/money';
import { computeQuote, validateGifts, validateQuoteInput } from '@/lib/quote/calc';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import type { FeeLine } from '@/lib/quote/types';
import {
  createEditorReducer,
  documentFields,
  findCatalogCar,
  initialEditorState,
  toGiftLines,
  toQuoteInput,
  toSnapshot,
  type EditorAction,
  type EditorCatalog,
  type EditorGift,
} from './editor-state';
import { QuotePreview } from './QuotePreview';

export interface QuoteEditorProps {
  catalog: EditorCatalog;
  consultant: QuoteSnapshot['consultant'];
  leads: LeadOption[];
  initial: Parameters<typeof initialEditorState>[1];
  quoteId: string | null;
}

type Dispatch = (a: EditorAction) => void;

const LEAVE_WARNING = 'Báo giá chưa lưu. Rời trang?';

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{children}</p>;
}

/** Màn hình tạo/sửa báo giá: một trang cuộn dọc, thanh tổng tiền dính đáy màn hình. */
export function QuoteEditor({ catalog, consultant, leads, initial, quoteId }: QuoteEditorProps) {
  const router = useRouter();
  const reducer = useMemo(() => createEditorReducer(catalog), [catalog]);
  const [state, dispatch] = useReducer(reducer, initial, (init) => initialEditorState(catalog, init));
  const [previewNow] = useState(() => new Date());
  const [previewOpen, setPreviewOpen] = useState(false);
  const captureRef = useRef<HTMLDivElement>(null);
  const [saving, startSave] = useTransition();
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const from = initial.from;
  // Sửa báo giá: bản đã lưu giữ nguyên tư vấn viên, số, ngày, hạn hiệu lực và phần "giấy" (tiêu đề,
  // nhãn phí, đại lý, ghi chú). Chỉ giá và phí đổi, qua nút "Lấy giá hiện tại".
  const stored = from?.mode === 'edit' ? from.snapshot : undefined;
  const { labels, defaultGreeting } = useMemo(() => documentFields(catalog, stored), [catalog, stored]);
  const input = useMemo(() => toQuoteInput(state), [state]);
  const computation = useMemo(() => (input ? computeQuote(input, labels) : null), [input, labels]);
  const errors = useMemo(
    () => (input ? [...validateQuoteInput(input), ...validateGifts(toGiftLines(state))] : []),
    [input, state],
  );
  const preview = useMemo(
    () => (previewOpen ? toSnapshot(state, catalog, consultant, previewNow, stored) : null),
    [previewOpen, state, catalog, consultant, previewNow, stored],
  );
  const leadOptions = useMemo(() => leads.map((l) => ({ id: l.id, label: `${l.fullName} – ${l.phone}` })), [leads]);
  const locked = saving || saved;
  const canSave = input !== null && errors.length === 0 && !locked;

  const releaseLeaveGuard = useLeaveGuard(state.dirty, LEAVE_WARNING);

  const edit: Dispatch = (a) => {
    setSaveError(null);
    dispatch(a);
  };

  function save() {
    if (!canSave || !state.region) return;
    const snapshot = toSnapshot(state, catalog, consultant, new Date(), stored);
    if (!snapshot) return;
    const payload = { id: quoteId, leadId: state.customer.leadId, regionId: state.region.id, snapshot };
    setSaveError(null);
    startSave(async () => {
      const res = await callAction(() => saveQuote(payload));
      if (!res.ok) {
        setSaveError(res.error);
        return;
      }
      setSaved(true);
      dispatch({ type: 'markSaved' });
      // Đã lưu: thôi cảnh báo rời trang trước khi chuyển sang trang xem báo giá.
      const url = `/admin/bao-gia/${res.data.id}`;
      if (releaseLeaveGuard()) router.replace(url);
      else router.push(url);
    });
  }

  const found = findCatalogCar(catalog, state.car);
  const model = state.car ? catalog.models.find((m) => m.id === state.car!.modelId) : undefined;
  const regionInCatalog = state.region ? catalog.regions.some((r) => r.id === state.region!.id) : false;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-bold text-gray-900">{quoteId ? 'Sửa báo giá' : 'Tạo báo giá'}</h1>
        {stored?.number && <span className="text-lg font-semibold text-ford">{stored.number}</span>}
        {from?.mode === 'duplicate' && from.snapshot.number && (
          <span className="text-sm text-gray-600">Nhân bản từ {from.snapshot.number}</span>
        )}
      </div>

      <fieldset disabled={locked} className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">Nội dung báo giá</legend>

        <Card title="Khách">
          <Combobox
            id="quote-customer"
            label="Khách hàng"
            value={state.customer.name}
            options={leadOptions}
            placeholder={`để trống = ${defaultGreeting}`}
            hint={state.customer.leadId ? 'Đã gắn với khách trong danh sách' : undefined}
            onInputChange={(name) => edit({ type: 'setCustomer', leadId: null, name, phone: state.customer.phone })}
            onSelect={(o) => {
              const lead = leads.find((l) => l.id === o.id);
              if (lead) edit({ type: 'setCustomer', leadId: lead.id, name: lead.fullName, phone: lead.phone });
            }}
          />
          <Input
            id="quote-phone"
            label="Số điện thoại khách"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={state.customer.phone}
            onChange={(e) =>
              edit({ type: 'setCustomer', leadId: state.customer.leadId, name: state.customer.name, phone: e.target.value })
            }
          />
        </Card>

        <Card title="Xe">
          {state.car && !found && (
            <Notice>
              Xe trong báo giá:{' '}
              <strong>
                {state.car.modelName} {state.car.variantName}
                {state.car.colorName ? ` – ${state.car.colorName}` : ''}
              </strong>
              . Xe này không còn trong danh mục; chọn xe khác để thay.
            </Notice>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Select
              id="quote-model"
              label="Xe"
              value={model?.id ?? ''}
              onChange={(e) => e.target.value && edit({ type: 'selectModel', modelId: e.target.value })}
            >
              <option value="" disabled>
                Chọn xe
              </option>
              {catalog.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <Select
              id="quote-variant"
              label="Phiên bản"
              value={found?.variant.id ?? ''}
              disabled={!model}
              onChange={(e) => e.target.value && edit({ type: 'selectVariant', variantId: e.target.value })}
            >
              {!found && (
                <option value="" disabled>
                  Chọn phiên bản
                </option>
              )}
              {model?.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
            <Select
              id="quote-color"
              label="Màu"
              value={found ? (state.car?.colorId ?? '') : ''}
              disabled={!found || found.model.colors.length === 0}
              onChange={(e) => edit({ type: 'selectColor', colorId: e.target.value || null })}
            >
              <option value="">{found && found.model.colors.length === 0 ? 'Không có màu' : 'Không ghi màu'}</option>
              {found?.model.colors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          {state.region && !regionInCatalog && (
            <Notice>
              Nơi đăng ký trong báo giá: <strong>{state.region.name}</strong> (không còn trong danh mục).
            </Notice>
          )}
          <Select
            id="quote-region"
            label="Nơi đăng ký"
            value={regionInCatalog ? state.region!.id : ''}
            onChange={(e) => e.target.value && edit({ type: 'selectRegion', regionId: e.target.value })}
          >
            <option value="" disabled>
              Chọn nơi đăng ký
            </option>
            {catalog.regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </Card>

        <Card title="Giá xe">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <MoneyInput
              id="quote-list-price"
              label="Giá xe"
              value={state.car ? state.listPrice : null}
              disabled={!state.car}
              onChange={(v) => edit({ type: 'setMoney', field: 'listPrice', value: v ?? 0 })}
            />
            <MoneyInput
              id="quote-discount"
              label="Giảm giá"
              value={state.car ? state.discount : null}
              disabled={!state.car}
              onChange={(v) => edit({ type: 'setMoney', field: 'discount', value: v ?? 0 })}
            />
          </div>
          {computation && (
            <p className="text-base text-gray-800">
              Giá ưu đãi: <strong>{formatVnd(computation.totals.specialPrice)}</strong>
            </p>
          )}
        </Card>

        <Card title="Chi phí đăng ký">
          {computation && state.fees ? (
            <>
              <p className="text-sm text-gray-600">Mỗi dòng tự tính, sửa tay được; bấm ↺ để tính lại.</p>
              <ul className="flex flex-col gap-4">
                {computation.lines.map((line) =>
                  line.key === 'physical_insurance' ? (
                    <PhysicalInsuranceRow
                      key={line.key}
                      line={line}
                      enabled={state.fees!.physicalInsurance.enabled}
                      rate={state.fees!.physicalInsurance.rate}
                      dispatch={edit}
                    />
                  ) : (
                    <li key={line.key}>
                      <FeeRow line={line} dispatch={edit} />
                    </li>
                  ),
                )}
              </ul>
              <p className="flex justify-between border-t border-gray-200 pt-3 text-base text-gray-900">
                <span>Tổng chi phí đăng ký</span>
                <strong>{formatVnd(computation.totals.feesTotal)}</strong>
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-600">Chọn xe và nơi đăng ký để tính chi phí.</p>
          )}
        </Card>

        <Card title="Đặt cọc">
          <MoneyInput
            id="quote-deposit"
            label="Đã cọc"
            value={state.deposit}
            onChange={(v) => edit({ type: 'setMoney', field: 'deposit', value: v ?? 0 })}
          />
        </Card>

        <Card title="Quà tặng">
          <GiftList gifts={state.gifts} dispatch={edit} />
        </Card>

        {from && (
          <div className="flex flex-col gap-2">
            <Button variant="secondary" className="self-start" onClick={() => edit({ type: 'refreshPrices' })}>
              Lấy giá hiện tại
            </Button>
            <div role="status">
              {state.refreshUnavailable && (
                <Notice>Xe này không còn trong danh mục, không lấy được giá hiện tại</Notice>
              )}
            </div>
          </div>
        )}
      </fieldset>

      {input && (
        <details
          open={previewOpen}
          onToggle={(e) => setPreviewOpen(e.currentTarget.open)}
          className="group rounded-xl border border-gray-200 bg-white"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-lg font-semibold text-gray-900 [&::-webkit-details-marker]:hidden">
            <span>Xem trước</span>
            <span aria-hidden="true" className="text-gray-500 transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="border-t border-gray-200 p-2">
            {preview && <QuotePreview snapshot={preview} captureRef={captureRef} />}
          </div>
        </details>
      )}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 mt-2 flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-lg md:bottom-4">
        {computation ? (
          <p className="text-base font-semibold text-gray-900">
            {`Lăn bánh ${formatVnd(computation.totals.onRoad)} · Còn lại ${formatVnd(computation.totals.remaining)}`}
          </p>
        ) : (
          <p className="text-sm text-gray-600">Chọn xe và nơi đăng ký để tính giá lăn bánh</p>
        )}
        <div role="alert">
          {errors.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm text-red-600">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {saveError && <p className="text-sm text-red-600">{saveError}</p>}
        </div>
        <Button onClick={save} disabled={!canSave}>
          {saving || saved ? 'Đang lưu…' : 'Lưu & xem trước'}
        </Button>
      </div>
    </div>
  );
}

function FeeRow({ line, dispatch }: { line: FeeLine; dispatch: Dispatch }) {
  const id = `quote-fee-${line.key}`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-6 items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-gray-800">
          {line.label}
        </label>
        {line.overridden && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-orange-700">
            <span aria-hidden="true" className="size-2 rounded-full bg-orange-500" />
            Sửa tay
          </span>
        )}
      </div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <MoneyInput
            id={id}
            value={line.amount}
            hint={line.overridden && line.autoAmount !== null ? `Tự tính: ${formatVnd(line.autoAmount)}` : undefined}
            onChange={(v) =>
              dispatch(v === null ? { type: 'resetFee', key: line.key } : { type: 'overrideFee', key: line.key, value: v })
            }
          />
        </div>
        {line.overridden && (
          <button
            type="button"
            aria-label="Tính lại"
            title="Tính lại"
            onClick={() => dispatch({ type: 'resetFee', key: line.key })}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-gray-300 bg-white text-xl text-gray-800 hover:bg-gray-50"
          >
            ↺
          </button>
        )}
      </div>
    </div>
  );
}

function PhysicalInsuranceRow({
  line,
  enabled,
  rate,
  dispatch,
}: {
  line: FeeLine;
  enabled: boolean;
  rate: number;
  dispatch: Dispatch;
}) {
  return (
    <li className="flex flex-col gap-2">
      <label className="flex min-h-11 items-center gap-3 text-base text-gray-900">
        <input
          type="checkbox"
          className="size-5"
          checked={enabled}
          onChange={(e) => dispatch({ type: 'setPhysicalInsurance', enabled: e.target.checked })}
        />
        {line.label}
      </label>
      {enabled && (
        <div className="grid grid-cols-[7rem_1fr] items-start gap-2">
          <PercentInput
            id="quote-physical-rate"
            label="Tỷ lệ"
            value={rate}
            onChange={(r) => dispatch({ type: 'setPhysicalInsurance', enabled: true, rate: r })}
          />
          <FeeRow line={{ ...line, label: 'Số tiền' }} dispatch={dispatch} />
        </div>
      )}
    </li>
  );
}

function GiftList({ gifts, dispatch }: { gifts: EditorGift[]; dispatch: Dispatch }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {gifts.length === 0 && <p className="text-sm text-gray-500">Chưa có quà tặng nào.</p>}
      <ul className="flex flex-col gap-2">
        {gifts.map((g) => (
          <li key={g.key} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <label className="flex min-h-11 flex-1 items-center gap-3 text-base text-gray-900">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={g.checked}
                  onChange={() => dispatch({ type: 'toggleGift', key: g.key })}
                />
                <span>{g.name}</span>
              </label>
              {g.giftId === null && (
                <button
                  type="button"
                  aria-label={`Xóa quà ${g.name}`}
                  onClick={() => dispatch({ type: 'removeGift', key: g.key })}
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-2xl text-gray-500 hover:bg-gray-100"
                >
                  ×
                </button>
              )}
            </div>
            {g.kind === 'valued' && g.checked && (
              <div className="pl-8">
                <MoneyInput
                  id={`quote-gift-${g.key}`}
                  label="Trị giá"
                  value={g.value}
                  onChange={(v) => dispatch({ type: 'setGiftValue', key: g.key, value: v })}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      {adding ? (
        <AddGiftForm
          onCancel={() => setAdding(false)}
          onAdd={(gift) => {
            dispatch({ type: 'addCustomGift', ...gift });
            setAdding(false);
          }}
        />
      ) : (
        <Button variant="ghost" className="self-start" onClick={() => setAdding(true)}>
          + Thêm quà
        </Button>
      )}
    </div>
  );
}

function AddGiftForm({
  onAdd,
  onCancel,
}: {
  onAdd: (g: { name: string; kind: 'accessory' | 'valued'; value: number | null }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'accessory' | 'valued'>('accessory');
  const [value, setValue] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
      <Input id="quote-new-gift-name" label="Tên quà" value={name} onChange={(e) => setName(e.target.value)} />
      <Select
        id="quote-new-gift-kind"
        label="Loại"
        value={kind}
        onChange={(e) => setKind(e.target.value === 'valued' ? 'valued' : 'accessory')}
      >
        <option value="accessory">Phụ kiện tặng</option>
        <option value="valued">Khuyến mãi có trị giá</option>
      </Select>
      {kind === 'valued' && <MoneyInput id="quote-new-gift-value" label="Trị giá" value={value} onChange={setValue} />}
      <div className="flex gap-2">
        <Button
          disabled={!name.trim()}
          onClick={() => onAdd({ name: name.trim(), kind, value: kind === 'valued' ? value : null })}
        >
          Thêm
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </div>
  );
}
