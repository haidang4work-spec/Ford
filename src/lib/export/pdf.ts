import { pngSize } from './png';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 10;
const BOX_W = PAGE_W - 2 * MARGIN;
const BOX_H = PAGE_H - 2 * MARGIN;

/** Vị trí ảnh trên trang A4 (mm): lề 10mm, giữ tỷ lệ, căn giữa ngang, ảnh cao thì thu nhỏ. */
export function fitOnA4(
  imgW: number,
  imgH: number,
): { x: number; y: number; w: number; h: number } {
  const widthLimited = imgH / imgW <= BOX_H / BOX_W;
  const w = widthLimited ? BOX_W : (imgW * BOX_H) / imgH;
  const h = widthLimited ? (imgH * BOX_W) / imgW : BOX_H;
  return { x: (PAGE_W - w) / 2, y: MARGIN, w, h };
}

/** Đặt ảnh PNG lên đúng 1 trang A4 dọc. */
export async function pngToA4Pdf(png: Blob): Promise<Blob> {
  const bytes = new Uint8Array(await png.arrayBuffer());
  const { width, height } = pngSize(bytes);
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { x, y, w, h } = fitOnA4(width, height);
  doc.addImage(bytes, 'PNG', x, y, w, h, undefined, 'FAST');
  return doc.output('blob');
}
