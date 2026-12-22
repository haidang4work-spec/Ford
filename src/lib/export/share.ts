/** Đủ lâu để trình duyệt bắt đầu tải trước khi thu hồi URL. */
const REVOKE_DELAY_MS = 10_000;

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

/** Mở bảng chia sẻ của máy nếu được, không thì tải file về. */
export async function shareOrDownload(
  blob: Blob,
  fileName: string,
  preferShare: boolean,
): Promise<'shared' | 'downloaded'> {
  if (preferShare) {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return 'shared';
      } catch (e) {
        // Người dùng tự đóng bảng chia sẻ: không tải về thay.
        if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
      }
    }
  }
  download(blob, fileName);
  return 'downloaded';
}
