/** Thu nhỏ để cạnh dài nhất không vượt `max`, giữ tỉ lệ; ảnh nhỏ hơn thì giữ nguyên. */
export function fitWithin(w: number, h: number, max: number): { width: number; height: number } {
  const longest = Math.max(w, h);
  if (longest <= max) return { width: w, height: h };
  const scale = max / longest;
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

export interface CompressedFileType {
  ext: 'webp' | 'jpg';
  contentType: 'image/webp' | 'image/jpeg';
}

/** Đuôi file và Content-Type để tải ảnh đã nén lên, theo `blob.type`. Không phải WebP/JPEG thì null. */
export function compressedFileType(type: string): CompressedFileType | null {
  if (type === 'image/webp') return { ext: 'webp', contentType: 'image/webp' };
  if (type === 'image/jpeg') return { ext: 'jpg', contentType: 'image/jpeg' };
  return null;
}

/**
 * Nén ảnh trong trình duyệt: thu nhỏ rồi xuất WebP. Safari/iOS không xuất được WebP từ canvas (trả PNG),
 * khi đó xuất JPEG cùng chất lượng. Kết quả luôn là WebP hoặc JPEG. Chỉ gọi ở client.
 */
export async function compressImage(file: File, max = 1600, quality = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, max);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh');
    ctx.drawImage(bitmap, 0, 0, width, height);
    const encode = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    let blob = await encode('image/webp');
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg');
    if (!blob || !compressedFileType(blob.type)) throw new Error('Không nén được ảnh');
    return blob;
  } finally {
    bitmap.close();
  }
}
