'use client';

import { useEffect, useRef, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase/browser';
import { compressedFileType, compressImage } from '@/lib/image/compress';
import { Button } from './Button';

interface Props {
  /** Thư mục trong bucket 'media', ví dụ "settings" hoặc "models/<id>". */
  folder: string;
  multiple?: boolean;
  onUploaded: (urls: string[]) => void;
  label?: string;
  /**
   * Báo đang tải (true) / đã xong (false). "Xong" là sau khi `onUploaded` đã chạy,
   * và cũng được báo khi ô bị gỡ giữa chừng. Form dùng để khóa nút Lưu trong lúc tải.
   */
  onBusyChange?: (busy: boolean) => void;
}

interface Item {
  key: number;
  name: string;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

const BUCKET = 'media';

export function ImageUploader({ folder, multiple = false, onUploaded, label, onBusyChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const onBusyChangeRef = useRef(onBusyChange);

  useEffect(() => {
    onBusyChangeRef.current = onBusyChange;
  });
  // Bận: báo true; hết bận hoặc bị gỡ khi đang bận: cleanup báo false.
  useEffect(() => {
    if (!busy) return;
    onBusyChangeRef.current?.(true);
    return () => onBusyChangeRef.current?.(false);
  }, [busy]);

  const patch = (key: number, next: Partial<Item>) =>
    setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...next } : i)));

  async function uploadOne(file: File, key: number): Promise<string | null> {
    if (!file.type.startsWith('image/')) {
      patch(key, { status: 'error', error: 'Tệp không phải ảnh' });
      return null;
    }
    try {
      const blob = await compressImage(file);
      // WebP, hoặc JPEG khi trình duyệt (Safari/iOS) không xuất được WebP.
      const type = compressedFileType(blob.type);
      if (!type) throw new Error('Không nén được ảnh');
      const supabase = createBrowserSupabase();
      const path = `${folder}/${crypto.randomUUID()}.${type.ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type.contentType });
      if (error) throw error;
      patch(key, { status: 'done' });
      return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    } catch {
      patch(key, { status: 'error', error: 'Tải ảnh lên thất bại' });
      return null;
    }
  }

  async function onPick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const added = list.map((f) => ({ key: ++counter.current, name: f.name, status: 'uploading' as const }));
    setItems(added);
    setBusy(true);
    try {
      const urls = (await Promise.all(list.map((f, i) => uploadOne(f, added[i].key)))).filter(
        (u): u is string => u !== null,
      );
      if (urls.length) onUploaded(urls);
    } finally {
      // Cùng lượt với cập nhật của onUploaded: form đã có ảnh mới trước khi hết bận.
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-label={label ?? 'Chọn ảnh'}
        onChange={(e) => void onPick(e.target.files)}
      />
      <Button
        variant="secondary"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {label ?? (multiple ? 'Tải ảnh lên' : 'Chọn ảnh')}
      </Button>
      {items.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm" aria-live="polite">
          {items.map((i) => (
            <li key={i.key} className="flex items-center justify-between gap-2">
              <span className="truncate text-gray-700">{i.name}</span>
              {i.status === 'uploading' && <span className="text-gray-500">Đang tải…</span>}
              {i.status === 'done' && <span className="text-green-700">Đã tải</span>}
              {i.status === 'error' && (
                <span role="alert" className="text-red-600">
                  {i.error}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
