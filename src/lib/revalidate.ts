import 'server-only';
import { revalidatePath, revalidateTag } from 'next/cache';

/**
 * Xóa cache dữ liệu công khai sau khi quản trị sửa xe/giá/cài đặt.
 * Next 16: `revalidateTag(tag, { expire: 0 })` hết hạn ngay, lượt đọc kế tiếp lấy dữ liệu mới.
 */
export function revalidatePublic(): void {
  revalidateTag('public-catalog', { expire: 0 });
  revalidateTag('public-settings', { expire: 0 });
  revalidatePath('/', 'layout');
}
