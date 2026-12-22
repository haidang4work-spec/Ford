/** PNG trong suốt 1×1, thay cho ảnh không tải được lúc chụp. */
const TRANSPARENT_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Giới hạn mỗi lần chụp (mặc định của html-to-image là 30 giây), như lúc tải ảnh cho Excel. */
const CAPTURE_TIMEOUT_MS = 10_000;

/** Kích thước thật (pixel) đọc từ đầu IHDR của file PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const isPng =
    bytes.length >= 24 && PNG_SIGNATURE.every((b, i) => bytes[i] === b);
  if (!isPng) throw new Error('Không phải ảnh PNG');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Chụp mẫu báo giá ở độ phân giải ×2. Ảnh lỗi thì bỏ ảnh, vẫn ra file. */
export async function renderQuotePng(node: HTMLElement): Promise<Blob> {
  await document.fonts.ready;
  const { toBlob } = await import('html-to-image');
  const options = {
    pixelRatio: 2,
    width: node.offsetWidth,
    height: node.offsetHeight,
    backgroundColor: '#ffffff',
    cacheBust: false,
    imagePlaceholder: TRANSPARENT_PNG,
    timeout: CAPTURE_TIMEOUT_MS,
  };
  let blob: Blob | null;
  try {
    blob = await toBlob(node, options);
  } catch {
    blob = await toBlob(node, {
      ...options,
      filter: (n) => n.tagName !== 'IMG',
    });
  }
  if (!blob) throw new Error('Không tạo được ảnh PNG');
  return blob;
}
