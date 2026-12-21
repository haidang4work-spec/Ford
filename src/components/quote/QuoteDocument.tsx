'use client';

import type { CSSProperties, ReactNode } from 'react';
import { formatDateVi } from '@/lib/dates';
import { formatVnd } from '@/lib/money';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { toUpperVi } from '@/lib/text';
import { QUOTE_COLORS, quoteVisibility, splitGifts } from './theme';

const B = `1px solid ${QUOTE_COLORS.border}`;
const cell: CSSProperties = { border: B, padding: '4px 8px' };
const red: CSSProperties = { color: QUOTE_COLORS.red, fontWeight: 700 };

function amount(n: number | null): string {
  if (n === null) return '';
  return n === 0 ? '-' : formatVnd(n);
}

function Row({
  bg,
  children,
}: {
  bg?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        borderTop: B,
        background: bg,
        padding: '8px 8px',
        alignItems: 'center',
      }}
    >
      {children}
    </div>
  );
}

export function QuoteDocument({ snapshot: s }: { snapshot: QuoteSnapshot }) {
  const vis = quoteVisibility(s);
  const { accessories, valued } = splitGifts(s.gifts);
  const carLine = [
    toUpperVi(`${s.car.modelName} ${s.car.variantName}`),
    s.car.colorName ? ` – ${s.car.colorName}` : '',
  ].join('');
  const sideBySide = accessories.length > 0 && valued.length > 0;

  return (
    <div
      data-testid="quote-document"
      style={{
        width: 800,
        background: '#fff',
        color: '#000',
        border: B,
        fontSize: 14,
        lineHeight: 1.4,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ padding: '4px 8px', fontSize: 12 }}>
        {s.number ? `Số: ${s.number} · ` : ''}Ngày lập: {formatDateVi(s.createdAt)}
      </div>
      <div
        style={{
          background: QUOTE_COLORS.title,
          borderTop: B,
          padding: '8px',
          textAlign: 'center',
          fontWeight: 700,
          fontSize: 28,
        }}
      >
        {s.title}
      </div>
      <div style={{ borderTop: B, padding: '6px 8px', fontWeight: 700 }}>
        Kính gửi: {s.greeting}
      </div>
      <div style={{ borderTop: B, padding: '6px 8px', fontWeight: 700 }}>
        {carLine}
      </div>
      <div style={{ display: 'flex', borderTop: B, minHeight: 220 }}>
        <div
          style={{
            flex: 1,
            borderRight: B,
            padding: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Logo url={s.dealer.logoUrl} name={s.dealer.name} />
        </div>
        <div
          style={{
            flex: 1,
            padding: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CarImage url={s.car.imageUrl} />
        </div>
      </div>

      <Row bg={QUOTE_COLORS.price}>
        <div style={{ flex: 1, display: 'flex', gap: 12, fontWeight: 700 }}>
          <span>GIÁ XE</span>
          <span>{formatVnd(s.totals.listPrice)}</span>
        </div>
        {vis.discountRows && (
          <div style={{ flex: 1, display: 'flex', gap: 12 }}>
            <span>Giảm giá</span>
            <span>{formatVnd(s.totals.discount)}</span>
          </div>
        )}
      </Row>
      {vis.discountRows && (
        <Row bg={QUOTE_COLORS.special}>
          <span style={{ flex: 1, fontWeight: 700 }}>
            Giá Xe Ưu Đãi Đặc Biệt
          </span>
          <span style={{ ...red, fontSize: 18 }}>
            {formatVnd(s.totals.specialPrice)}
          </span>
        </Row>
      )}

      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          borderTop: B,
          tableLayout: 'fixed',
        }}
      >
        <colgroup>
          <col style={{ width: '38%' }} />
          <col style={{ width: '22%' }} />
          <col style={{ width: '40%' }} />
        </colgroup>
        <thead>
          <tr style={{ fontWeight: 700 }}>
            <th style={{ ...cell, textAlign: 'left', borderLeft: 0 }}>
              CHI PHÍ ĐĂNG KÝ XE
            </th>
            <th style={{ ...cell, textAlign: 'right' }}>VND</th>
            <th style={{ ...cell, textAlign: 'left', borderRight: 0 }}>
              Chứng từ
            </th>
          </tr>
        </thead>
        <tbody>
          {s.lines.map((l) => (
            <tr key={l.key} data-fee={l.key}>
              <td style={{ ...cell, borderLeft: 0 }}>{l.label}</td>
              <td style={{ ...cell, textAlign: 'right' }}>
                {amount(l.amount)}
              </td>
              <td
                style={{
                  ...cell,
                  borderRight: 0,
                  background:
                    l.key === 'registration_tax' && l.amount === 0
                      ? QUOTE_COLORS.zeroTax
                      : undefined,
                }}
              >
                {l.document}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Row>
        <span style={{ flex: 1, fontWeight: 700 }}>Tổng số tiền đăng ký xe</span>
        <span style={{ fontWeight: 700 }}>{formatVnd(s.totals.feesTotal)}</span>
      </Row>

      <div
        style={{
          background: QUOTE_COLORS.title,
          borderTop: B,
          padding: '8px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span style={{ flex: 1, fontWeight: 700, fontSize: 20 }}>
          GIÁ LĂN BÁNH
        </span>
        <span style={{ ...red, fontSize: 26 }}>{formatVnd(s.totals.onRoad)}</span>
      </div>
      {vis.depositRows && (
        <>
          <Row>
            <span style={{ flex: 1 }}>Đã cọc</span>
            <span>{formatVnd(s.totals.deposit)}</span>
          </Row>
          <Row>
            <span style={{ flex: 1, fontWeight: 700 }}>Còn lại thanh toán</span>
            <span style={red}>{formatVnd(s.totals.remaining)}</span>
          </Row>
        </>
      )}

      {vis.gifts && (
        <div style={{ display: 'flex', borderTop: B, alignItems: 'stretch' }}>
          {accessories.length > 0 && (
            <GiftColumn
              title="PHỤ KIỆN"
              bordered={sideBySide}
              rows={accessories.map((g) => ({ name: g.name, right: 'TẶNG' }))}
            />
          )}
          {valued.length > 0 && (
            <GiftColumn
              title="KHUYẾN MÃI"
              bordered={false}
              rows={valued.map((g) => ({
                name: g.name,
                right: `TRỊ GIÁ ${formatVnd(g.value ?? 0)}`,
              }))}
            />
          )}
        </div>
      )}

      <div style={{ borderTop: B, padding: '8px', fontSize: 13 }}>
        <div style={{ fontWeight: 700 }}>
          {[
            s.consultant.title,
            s.consultant.name,
            s.consultant.phone ? `SĐT: ${s.consultant.phone}` : null,
            s.consultant.zalo ? `Zalo: ${s.consultant.zalo}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
        <div>
          {[s.dealer.name, s.dealer.address, s.dealer.hotline && `Hotline: ${s.dealer.hotline}`]
            .filter(Boolean)
            .join(' · ')}
        </div>
        <div>Báo giá có hiệu lực đến {formatDateVi(s.validUntil)}</div>
        {s.footerNote && <div style={{ whiteSpace: 'pre-wrap' }}>{s.footerNote}</div>}
      </div>
    </div>
  );
}

function GiftColumn({
  title,
  rows,
  bordered,
}: {
  title: string;
  rows: { name: string; right: string }[];
  bordered: boolean;
}) {
  return (
    <div style={{ flex: 1, borderRight: bordered ? B : undefined, minWidth: 0 }}>
      <div style={{ padding: '4px 8px', fontWeight: 700, borderBottom: B }}>
        {title}
      </div>
      {rows.map((r, i) => (
        <div
          key={i}
          style={{ display: 'flex', gap: 8, padding: '3px 8px', alignItems: 'flex-start' }}
        >
          <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            {r.name}
          </span>
          <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{r.right}</span>
        </div>
      ))}
    </div>
  );
}

function Logo({ url, name }: { url: string | null; name: string }) {
  return (
    <>
      <span
        style={{ fontWeight: 700, fontSize: 18, display: url ? 'none' : 'block' }}
        data-fallback
      >
        {name}
      </span>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={name}
          crossOrigin="anonymous"
          style={{ maxWidth: '100%', maxHeight: 100, objectFit: 'contain' }}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            const fb = e.currentTarget.previousElementSibling as HTMLElement | null;
            if (fb) fb.style.display = 'block';
          }}
        />
      )}
    </>
  );
}

function CarImage({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      crossOrigin="anonymous"
      style={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain' }}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
