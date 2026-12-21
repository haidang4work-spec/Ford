import { describe, expect, test } from 'vitest';
import type { Worksheet } from 'exceljs';
import { buildQuoteWorkbook } from '@/lib/export/xlsx';
import { LONG_SNAPSHOT, SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import { recomputeSnapshot } from '@/lib/quote/snapshot';
import { FEE_KEYS } from '@/lib/quote/types';

/** Chỉ đủ chữ ký + IHDR để đọc kích thước; exceljs không giải mã ảnh. */
function fakePng(width: number, height: number): ArrayBuffer {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // "IHDR"
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes.buffer;
}

async function sheet(...args: Parameters<typeof buildQuoteWorkbook>): Promise<Worksheet> {
  return (await buildQuoteWorkbook(...args)).worksheets[0];
}

test('Excel: số liệu và công thức', async () => {
  const ws = (await buildQuoteWorkbook(SAMPLE_SNAPSHOT, {})).worksheets[0];
  expect(ws.getCell('B5').value).toBe(2599000000); expect(ws.getCell('D5').value).toBe(900000000);
  expect(ws.getCell('C6').value).toMatchObject({ formula: 'B5-D5', result: 1699000000 });
  expect(ws.getCell('C10').value).toBe(14000000); expect(ws.getCell('C16').value).toMatchObject({ formula: 'SUM(C9:C15)', result: 22180700 });
  expect(ws.getCell('C18').value).toMatchObject({ result: 1721180700 }); expect(ws.getCell('C20').value).toMatchObject({ result: 1671180700 });
  expect(ws.getCell('A1').fill).toMatchObject({ fgColor: { argb: 'FFFFF200' } }); expect(ws.getCell('C16').numFmt).toBe('#,##0');
});

test('Excel: giảm giá 0 và cọc 0 thì ẩn hàng', async () => {
  const s = recomputeSnapshot({
    ...SAMPLE_SNAPSHOT,
    input: { ...SAMPLE_SNAPSHOT.input, discount: 0, deposit: 0 },
  });
  const ws = await sheet(s, {});
  expect(ws.getRow(6).hidden).toBe(true);
  expect(ws.getRow(19).hidden).toBe(true);
  expect(ws.getRow(20).hidden).toBe(true);
  expect(ws.getCell('D5').value).toBe(0);
  expect(ws.getCell('C19').value).toBe(0);
  expect(ws.getCell('C6').value).toMatchObject({ formula: 'B5-D5', result: 2599000000 });
  expect(ws.getCell('C20').value).toMatchObject({ formula: 'C18-C19', result: s.totals.onRoad });
});

test('Excel: mẫu đầy đủ không ẩn hàng nào', async () => {
  const ws = await sheet(SAMPLE_SNAPSHOT, {});
  for (const r of [6, 19, 20, 22]) expect(ws.getRow(r).hidden).toBe(false);
});

describe('Excel: bố cục', () => {
  test('tên sheet, tiêu đề gộp, kính gửi, tên xe', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, {});
    expect(ws.name).toBe('Báo giá');
    expect(ws.getCell('A1').value).toBe('THƯ BÁO GIÁ');
    expect(ws.getCell('D1').isMerged).toBe(true);
    expect(ws.getCell('A2').value).toBe('Kính gửi: ANH MINH');
    expect(ws.getCell('D2').value).toBe('Số: BG-2026-0123\nNgày lập: 21/12/2026');
    expect(ws.getCell('A3').value).toBe('MUSTANG MACH-E PREMIUM');
    expect(ws.getCell('A1').font).toMatchObject({ name: 'Arial', bold: true });
    expect(ws.getCell('D16').font).toMatchObject({ name: 'Arial' });
  });

  test('7 dòng phí theo FEE_KEYS, số tiền null là ô trống', async () => {
    const s = recomputeSnapshot({
      ...SAMPLE_SNAPSHOT,
      input: {
        ...SAMPLE_SNAPSHOT.input,
        fees: {
          ...SAMPLE_SNAPSHOT.input.fees,
          physicalInsurance: { enabled: true, rate: 0.014 },
        },
      },
    });
    const ws = await sheet(s, {});
    FEE_KEYS.forEach((key, i) => {
      const line = s.lines.find((l) => l.key === key)!;
      const row = 9 + i;
      expect(ws.getCell(`A${row}`).value).toBe(line.label);
      expect(ws.getCell(`C${row}`).value).toBe(line.amount);
      expect(ws.getCell(`D${row}`).value).toBe(line.document || null);
      expect(ws.getCell(`C${row}`).numFmt).toBe('#,##0;-#,##0;"-"');
    });
    const empty = await sheet(SAMPLE_SNAPSHOT, {});
    expect(empty.getCell('C13').value).toBeNull();
  });

  test('thuế trước bạ 0: chứng từ tô xanh, ghi lý do', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, {});
    expect(ws.getCell('C9').value).toBe(0);
    expect(ws.getCell('D9').value).toBe('Thuế trước bạ xe điện 0%');
    expect(ws.getCell('D9').fill).toMatchObject({ fgColor: { argb: 'FF92D050' } });
    expect(ws.getCell('D10').fill).toBeUndefined();
  });

  test('màu hàng và số tiền đỏ đậm', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, {});
    expect(ws.getCell('D5').fill).toMatchObject({ fgColor: { argb: 'FFF8B133' } });
    expect(ws.getCell('C6').fill).toMatchObject({ fgColor: { argb: 'FFE8B9B9' } });
    expect(ws.getCell('D18').fill).toMatchObject({ fgColor: { argb: 'FFFFF200' } });
    for (const a of ['C6', 'C18', 'C20']) {
      expect(ws.getCell(a).font).toMatchObject({ bold: true, color: { argb: 'FFE21B1B' } });
    }
    expect(ws.getCell('C18').value).toMatchObject({ formula: 'C6+C16' });
    expect(ws.getCell('D18').value).toBe('(Giá Xe + Phí Đăng Ký Xe)');
    expect(ws.getCell('B5').numFmt).toBe('#,##0');
    expect(ws.getCell('C19').numFmt).toBe('#,##0');
    expect(ws.getCell('C9').border).toMatchObject({ top: { style: 'thin' } });
  });

  test('quà: phụ kiện TẶNG rồi quà có trị giá, sau đó chân trang', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, {});
    const rows: unknown[][] = [];
    ws.eachRow((row, n) => {
      const d = row.getCell(4);
      if (n >= 22) rows.push([row.getCell(1).value, d.isMerged ? 'A:D' : d.value]);
    });
    expect(rows).toEqual([
      ['QUÀ TẶNG', 'TRỊ GIÁ'],
      ['PHỤ KIỆN', null],
      ['Bao da tay lái chính hãng', 'TẶNG'],
      ['Bao da hồ sơ', 'TẶNG'],
      ['Thẻ cứu hộ miễn phí 24/7', 'TẶNG'],
      ['KHUYẾN MÃI', null],
      ['Miễn phí 5 năm sạc pin', 50000000],
      ['Bộ sạc 3,5 kWh + bộ sạc 7 kWh', 12000000],
      ['Rèm che kính xe + Dán film 3M', 16000000],
      ['Tư vấn bán hàng · Nguyễn Văn A · SĐT: 0900000000 · Zalo: 0900000000', 'A:D'],
      ['Đại lý Ford Mẫu · 1 Đường Mẫu, TP. Hồ Chí Minh · Hotline: 1800 0000', 'A:D'],
      ['Báo giá có hiệu lực đến 28/12/2026', 'A:D'],
    ]);
  });

  test('không có quà thì ẩn khối quà', async () => {
    const ws = await sheet({ ...SAMPLE_SNAPSHOT, gifts: [] }, {});
    expect(ws.getRow(22).hidden).toBe(true);
    expect(ws.getCell('A23').value).toMatch(/^Tư vấn bán hàng/);
  });

  test('báo giá dài: ghi chú nhiều dòng, hàng cao theo nội dung', async () => {
    const ws = await sheet(LONG_SNAPSHOT, {});
    let noteRow = 0;
    ws.eachRow((row, n) => {
      if (row.getCell(1).value === LONG_SNAPSHOT.footerNote) noteRow = n;
    });
    expect(noteRow).toBeGreaterThan(23);
    expect(ws.getRow(noteRow).height).toBeGreaterThanOrEqual(4 * 14);
    expect(ws.getCell(`A${noteRow}`).alignment).toMatchObject({ wrapText: true });
    expect(ws.getRow(2).height).toBeGreaterThan(20);
  });

  test('trang in A4 dọc, vừa 1 trang ngang', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, {});
    expect(ws.pageSetup).toMatchObject({
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    });
  });
});

describe('Excel: ảnh', () => {
  test('không có ảnh: không nhúng ảnh, ô logo ghi tên đại lý', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, { logo: null, car: null });
    expect(ws.getImages()).toHaveLength(0);
    expect(ws.getCell('A4').value).toBe('Đại lý Ford Mẫu');
  });

  test('logo trên A4:B4, ảnh xe trên C4:D4, giữ tỷ lệ', async () => {
    const ws = await sheet(SAMPLE_SNAPSHOT, {
      logo: fakePng(400, 200),
      car: fakePng(300, 600),
    });
    const [logo, car] = ws.getImages();
    const ext = (img: typeof logo) =>
      (img.range as unknown as { ext: { width: number; height: number } }).ext;
    const colPx = (c: number) => ws.getColumn(c + 1).width! * 7;
    const leftPx = (img: typeof logo) => {
      let px = img.range.tl.nativeColOff / 9525;
      for (let c = 0; c < img.range.tl.nativeCol; c++) px += colPx(c);
      return px;
    };
    const centerPx = (img: typeof logo) => leftPx(img) + ext(img).width / 2;
    expect(logo.range.tl.nativeRow).toBe(3);
    expect(car.range.tl.nativeRow).toBe(3);
    expect(centerPx(logo)).toBeCloseTo((colPx(0) + colPx(1)) / 2, 0);
    expect(centerPx(car)).toBeCloseTo(colPx(0) + colPx(1) + (colPx(2) + colPx(3)) / 2, 0);
    expect(car.range.tl.nativeCol).toBeGreaterThanOrEqual(2);
    expect(ext(logo).width / ext(logo).height).toBeCloseTo(2, 2);
    expect(ext(car).width / ext(car).height).toBeCloseTo(0.5, 2);
    const rowPx = (ws.getRow(4).height * 4) / 3;
    expect(ext(logo).height).toBeLessThanOrEqual(rowPx);
    expect(ext(car).height).toBeLessThanOrEqual(rowPx);
    expect(ws.getCell('A4').value).toBeNull();
  });

  test('ghi ra file và đọc lại vẫn giữ công thức, hàng ẩn', async () => {
    const s = recomputeSnapshot({
      ...SAMPLE_SNAPSHOT,
      input: { ...SAMPLE_SNAPSHOT.input, deposit: 0 },
    });
    const wb = await buildQuoteWorkbook(s, { logo: fakePng(10, 10) });
    const buf = await wb.xlsx.writeBuffer();
    const { default: ExcelJS } = await import('exceljs');
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(buf);
    const ws = back.getWorksheet('Báo giá')!;
    expect(ws.getCell('C18').value).toMatchObject({ formula: 'C6+C16', result: s.totals.onRoad });
    expect(ws.getRow(19).hidden).toBe(true);
  });
});
