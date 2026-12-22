/** Dữ liệu ảnh của một dòng xe mà thư viện ảnh trang /xe/[slug] cần. */
export interface GalleryModel {
  heroImageUrl: string | null;
  images: { url: string; colorId: string | null }[];
  colors: { id: string; imageUrl: string | null }[];
}

/** Các ảnh của thư viện: ảnh đại diện trước, rồi ảnh của dòng xe theo thứ tự, bỏ trùng. */
export function galleryUrls(m: GalleryModel): string[] {
  return [m.heroImageUrl, ...m.images.map((i) => i.url)].filter(
    (u, i, all): u is string => !!u && all.indexOf(u) === i,
  );
}

/**
 * Ảnh lớn khi chọn màu: ảnh của màu, không có thì ảnh đầu tiên gắn với màu đó, không có nữa thì ảnh
 * mặc định (ảnh đầu của thư viện). Chưa chọn màu (null): ảnh mặc định. Không có ảnh nào: null.
 */
export function imageForColor(m: GalleryModel, colorId: string | null): string | null {
  const fallback = galleryUrls(m)[0] ?? null;
  if (!colorId) return fallback;
  const color = m.colors.find((c) => c.id === colorId);
  return color?.imageUrl ?? m.images.find((i) => i.colorId === colorId)?.url ?? fallback;
}
