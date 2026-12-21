import type {
  Alignment,
  Cell,
  CellValue,
  FillPattern,
  IAnchor,
  PaperSize,
  Workbook,
  Worksheet,
} from 'exceljs';
import { QUOTE_COLORS, quoteVisibility, splitGifts } from '@/components/quote/theme';
import { formatDateVi } from '@/lib/dates';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { FEE_KEYS } from '@/lib/quote/types';
import { toUpperVi } from '@/lib/text';
import { pngSize } from './png';

const SHEET_NAME = 'Báo giá';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FONT = 'Arial';
const MONEY = '#,##0';
/** Phí bằng 0 hiện "-" như bản xem trước. */
const FEE_MONEY = '#,##0;-#,##0;"-"';

/** Độ rộng cột A–D (ký tự) và quy đổi gần đúng ra pixel. */
const COL_WIDTHS = [24, 18, 20, 36];
const PX_PER_CHAR = 7;
const EMU_PER_PX = 9525;

/** Ước lượng chiều rộng chữ Arial 11 để đặt chiều cao hàng có xuống dòng. */
const CHAR_PX = 7.5;
const CAPS_CHAR_PX = 10.5;
const LINE_PT = 15;
const ROW_PT = 18;
const SPACER_PT = 8;
const IMAGE_ROW_PT = 120;
const IMAGE_PAD_PX = 6;
const MAX_IMAGE_PX = 800;
const IMAGE_TIMEOUT_MS = 10_000;

/** Số hàng theo sơ đồ ô cố định (công thức tham chiếu thẳng vào đây). */
const IMAGE_ROW = 4;
const GIFT_FIRST_ROW = 23;
const SPACERS = [7, 17, 21];

interface Style {
  bold?: boolean;
  size?: number;
  color?: string;
  numFmt?: string;
  align?: Partial<Alignment>;
}

const RED: Style = { bold: true, color: QUOTE_COLORS.red };
const RIGHT: Partial<Alignment> = { horizontal: 'right' };
const CENTER: Partial<Alignment> = { horizontal: 'center' };

const argb = (hex: string) => `FF${hex.slice(1).toUpperCase()}`;
const solid = (hex: string): FillPattern => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: argb(hex) },
});
const thin = { style: 'thin', color: { argb: argb(QUOTE_COLORS.border) } } as const;

/** Thư viện CommonJS: Node và bundler đặt nó vào `default`. */
async function loadExcelJS() {
  const mod = await import('exceljs');
  return mod.default ?? mod;
}

function colPx(col: number): number {
  return COL_WIDTHS[col] * PX_PER_CHAR;
}

function spanPx(from: number, to: number): number {
  let px = 0;
  for (let c = from; c <= to; c++) px += colPx(c);
  return px;
}

function textLines(text: string, widthPx: number, charPx: number): number {
  return text
    .split('\n')
    .reduce((n, part) => n + Math.max(1, Math.ceil((part.length * charPx) / (widthPx - 8))), 0);
}

function rowHeight(lines: number): number {
  return Math.max(ROW_PT, lines * LINE_PT + 4);
}

function put(ws: Worksheet, addr: string, value: CellValue, st: Style = {}): Cell {
  const cell = ws.getCell(addr);
  cell.value = value;
  cell.font = {
    name: FONT,
    size: st.size ?? 11,
    ...(st.bold && { bold: true }),
    ...(st.color && { color: { argb: argb(st.color) } }),
  };
  if (st.numFmt) cell.numFmt = st.numFmt;
  cell.alignment = { vertical: 'middle', wrapText: true, ...st.align };
  return cell;
}

function fillRow(ws: Worksheet, row: number, hex: string): void {
  for (let c = 1; c <= 4; c++) ws.getRow(row).getCell(c).fill = solid(hex);
}

/**
 * Neo theo EMU để căn giữa chính xác: đơn vị lệch của `col` thập phân trong exceljs
 * không phải pixel. Có `nativeCol` thì exceljs bỏ qua `col`/`row`.
 */
function anchorAt(firstCol: number, xPx: number, row: number, yPx: number): IAnchor {
  let col = firstCol;
  let x = xPx;
  while (col < COL_WIDTHS.length - 1 && x >= colPx(col)) {
    x -= colPx(col);
    col++;
  }
  return {
    col,
    row,
    nativeCol: col,
    nativeColOff: Math.round(x * EMU_PER_PX),
    nativeRow: row,
    nativeRowOff: Math.round(yPx * EMU_PER_PX),
  };
}

/** Đặt ảnh PNG vừa khung 2 cột của hàng 4, giữ tỷ lệ. Không đọc được thì bỏ qua. */
function placeImage(wb: Workbook, ws: Worksheet, png: ArrayBuffer, firstCol: number): boolean {
  let size: { width: number; height: number };
  try {
    size = pngSize(new Uint8Array(png));
  } catch {
    return false;
  }
  const boxW = spanPx(firstCol, firstCol + 1) - 2 * IMAGE_PAD_PX;
  const boxH = (IMAGE_ROW_PT * 4) / 3 - 2 * IMAGE_PAD_PX;
  const scale = Math.min(1, boxW / size.width, boxH / size.height);
  const w = Math.max(1, Math.round(size.width * scale));
  const h = Math.max(1, Math.round(size.height * scale));
  const id = wb.addImage({ buffer: png, extension: 'png' });
  ws.addImage(id, {
    tl: anchorAt(firstCol, IMAGE_PAD_PX + (boxW - w) / 2, IMAGE_ROW - 1, IMAGE_PAD_PX + (boxH - h) / 2),
    ext: { width: w, height: h },
    editAs: 'oneCell',
  });
  return true;
}

export async function buildQuoteWorkbook(
  s: QuoteSnapshot,
  images: { logo?: ArrayBuffer | null; car?: ArrayBuffer | null },
): Promise<Workbook> {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(SHEET_NAME, {
    pageSetup: {
      paperSize: 9 as PaperSize,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
    views: [{ showGridLines: false }],
  });
  ws.columns = COL_WIDTHS.map((width) => ({ width, style: { font: { name: FONT, size: 11 } } }));
  const vis = quoteVisibility(s);
  const t = s.totals;
  const height = (row: number, h: number) => {
    ws.getRow(row).height = h;
  };

  put(ws, 'A1', s.title, { bold: true, size: 20, align: CENTER });
  ws.mergeCells('A1:D1');
  fillRow(ws, 1, QUOTE_COLORS.title);
  height(1, 34);

  const greeting = `Kính gửi: ${s.greeting}`;
  const docInfo = [s.number && `Số: ${s.number}`, `Ngày lập: ${formatDateVi(s.createdAt)}`]
    .filter(Boolean)
    .join('\n');
  put(ws, 'A2', greeting, { bold: true });
  ws.mergeCells('A2:C2');
  put(ws, 'D2', docInfo, { size: 10, align: RIGHT });
  height(
    2,
    rowHeight(
      Math.max(
        textLines(greeting, spanPx(0, 2), CAPS_CHAR_PX),
        textLines(docInfo, colPx(3), CHAR_PX),
      ),
    ),
  );

  // Giống dòng tên xe của QuoteDocument.
  const carLine =
    toUpperVi(`${s.car.modelName} ${s.car.variantName}`) +
    (s.car.colorName ? ` – ${s.car.colorName}` : '');
  put(ws, 'A3', carLine, { bold: true });
  ws.mergeCells('A3:D3');
  height(3, rowHeight(textLines(carLine, spanPx(0, 3), CAPS_CHAR_PX)));

  ws.mergeCells('A4:B4');
  ws.mergeCells('C4:D4');
  const hasLogo = images.logo ? placeImage(wb, ws, images.logo, 0) : false;
  const hasCar = images.car ? placeImage(wb, ws, images.car, 2) : false;
  if (!hasLogo) put(ws, 'A4', s.dealer.name, { bold: true, size: 14, align: CENTER });
  height(IMAGE_ROW, hasLogo || hasCar ? IMAGE_ROW_PT : 30);

  put(ws, 'A5', 'GIÁ XE', { bold: true });
  put(ws, 'B5', t.listPrice, { bold: true, numFmt: MONEY });
  put(ws, 'C5', vis.discountRows ? 'Giảm giá' : null);
  put(ws, 'D5', t.discount, { numFmt: MONEY });
  fillRow(ws, 5, QUOTE_COLORS.price);
  height(5, ROW_PT);

  put(ws, 'A6', 'Giá Xe Ưu Đãi Đặc Biệt', { bold: true });
  ws.mergeCells('A6:B6');
  put(ws, 'C6', { formula: 'B5-D5', result: t.specialPrice }, { ...RED, size: 12, numFmt: MONEY });
  fillRow(ws, 6, QUOTE_COLORS.special);
  height(6, 20);
  ws.getRow(6).hidden = !vis.discountRows;

  put(ws, 'A8', 'CHI PHÍ ĐĂNG KÝ XE', { bold: true });
  ws.mergeCells('A8:B8');
  put(ws, 'C8', 'VND', { bold: true, align: RIGHT });
  put(ws, 'D8', 'Chứng từ', { bold: true });
  height(8, ROW_PT);

  FEE_KEYS.forEach((key, i) => {
    const r = 9 + i;
    const line = s.lines.find((l) => l.key === key);
    const label = line?.label ?? s.labels[key].label;
    const doc = line?.document || null;
    put(ws, `A${r}`, label);
    ws.mergeCells(`A${r}:B${r}`);
    put(ws, `C${r}`, line?.amount ?? null, { numFmt: FEE_MONEY, align: RIGHT });
    const docCell = put(ws, `D${r}`, doc);
    if (key === 'registration_tax' && line?.amount === 0) {
      docCell.fill = solid(QUOTE_COLORS.zeroTax);
    }
    height(
      r,
      rowHeight(
        Math.max(textLines(label, spanPx(0, 1), CHAR_PX), textLines(doc ?? '', colPx(3), CHAR_PX)),
      ),
    );
  });

  put(ws, 'A16', 'Tổng số tiền đăng ký xe', { bold: true });
  ws.mergeCells('A16:B16');
  put(ws, 'C16', { formula: 'SUM(C9:C15)', result: t.feesTotal }, { bold: true, numFmt: MONEY });
  height(16, ROW_PT);

  put(ws, 'A18', 'GIÁ LĂN BÁNH', { bold: true, size: 14 });
  ws.mergeCells('A18:B18');
  put(ws, 'C18', { formula: 'C6+C16', result: t.onRoad }, { ...RED, size: 14, numFmt: MONEY });
  put(ws, 'D18', '(Giá Xe + Phí Đăng Ký Xe)', { size: 10 });
  fillRow(ws, 18, QUOTE_COLORS.title);
  height(18, 26);

  put(ws, 'A19', 'Đã cọc');
  ws.mergeCells('A19:B19');
  put(ws, 'C19', t.deposit, { numFmt: MONEY });
  put(ws, 'A20', 'Còn lại thanh toán', { bold: true });
  ws.mergeCells('A20:B20');
  put(ws, 'C20', { formula: 'C18-C19', result: t.remaining }, { ...RED, numFmt: MONEY });
  for (const r of [19, 20]) {
    height(r, ROW_PT);
    ws.getRow(r).hidden = !vis.depositRows;
  }

  put(ws, 'A22', 'QUÀ TẶNG', { bold: true });
  ws.mergeCells('A22:C22');
  put(ws, 'D22', 'TRỊ GIÁ', { bold: true, align: RIGHT });
  height(22, ROW_PT);
  ws.getRow(22).hidden = !vis.gifts;

  const spacers = [...SPACERS];
  let r = GIFT_FIRST_ROW;
  const block = (title: string, rows: { name: string; right: CellValue; numFmt?: string }[]) => {
    if (rows.length === 0) return;
    put(ws, `A${r}`, title, { bold: true });
    ws.mergeCells(`A${r}:C${r}`);
    height(r++, ROW_PT);
    for (const g of rows) {
      put(ws, `A${r}`, g.name);
      ws.mergeCells(`A${r}:C${r}`);
      put(ws, `D${r}`, g.right, { bold: true, numFmt: g.numFmt, align: RIGHT });
      height(r++, rowHeight(textLines(g.name, spanPx(0, 2), CHAR_PX)));
    }
  };
  const { accessories, valued } = splitGifts(s.gifts);
  block(
    'PHỤ KIỆN',
    accessories.map((g) => ({ name: g.name, right: 'TẶNG' })),
  );
  block(
    'KHUYẾN MÃI',
    valued.map((g) => ({ name: g.name, right: g.value ?? 0, numFmt: MONEY })),
  );
  if (vis.gifts) spacers.push(r++);

  // Giống chân trang của QuoteDocument.
  const consultant = [
    s.consultant.title,
    s.consultant.name,
    s.consultant.phone && `SĐT: ${s.consultant.phone}`,
    s.consultant.zalo && `Zalo: ${s.consultant.zalo}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const dealer = [s.dealer.name, s.dealer.address, s.dealer.hotline && `Hotline: ${s.dealer.hotline}`]
    .filter(Boolean)
    .join(' · ');
  const footer: [string | null, boolean][] = [
    [consultant, true],
    [dealer, false],
    [`Báo giá có hiệu lực đến ${formatDateVi(s.validUntil)}`, false],
    [s.footerNote, false],
  ];
  for (const [text, bold] of footer) {
    if (!text) continue;
    put(ws, `A${r}`, text, { bold, size: 10 });
    ws.mergeCells(`A${r}:D${r}`);
    height(r++, rowHeight(textLines(text, spanPx(0, 3), CHAR_PX)));
  }

  for (let row = 1; row < r; row++) {
    if (spacers.includes(row)) {
      height(row, SPACER_PT);
      continue;
    }
    for (let c = 1; c <= 4; c++) {
      ws.getRow(row).getCell(c).border = { top: thin, left: thin, bottom: thin, right: thin };
    }
  }
  return wb;
}

/** Tải ảnh (webp, jpeg…) và vẽ lại thành PNG cho Excel. Lỗi gì cũng trả về null. */
async function fetchAsPng(url: string | null): Promise<ArrayBuffer | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    if (!res.ok) return null;
    const bitmap = await createImageBitmap(await res.blob());
    const scale = Math.min(1, MAX_IMAGE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    return png ? await png.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function quoteXlsxBlob(s: QuoteSnapshot): Promise<Blob> {
  const [logo, car] = await Promise.all([fetchAsPng(s.dealer.logoUrl), fetchAsPng(s.car.imageUrl)]);
  const wb = await buildQuoteWorkbook(s, { logo, car });
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: XLSX_MIME });
}
