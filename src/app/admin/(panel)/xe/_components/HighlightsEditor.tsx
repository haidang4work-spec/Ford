'use client';

import { useId } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, TextArea } from '@/components/ui/Input';
import type { ModelForm } from '@/lib/model-schema';

type Highlight = ModelForm['highlights'][number];

interface Props {
  highlights: Highlight[];
  onChange: (update: (current: Highlight[]) => Highlight[]) => void;
}

/** Điểm nổi bật: tiêu đề + nội dung. Dòng để trống cả hai sẽ bị bỏ khi lưu. */
export function HighlightsEditor({ highlights, onChange }: Props) {
  const uid = useId();
  const update = (index: number, patch: Partial<Highlight>) =>
    onChange((cur) => cur.map((h, i) => (i === index ? { ...h, ...patch } : h)));

  return (
    <div className="flex flex-col gap-4">
      {highlights.length === 0 && <p className="text-sm text-gray-500">Chưa có điểm nổi bật nào.</p>}
      <ul className="flex flex-col gap-3">
        {highlights.map((h, i) => (
          // Ô nhập có kiểm soát, không giữ trạng thái riêng: dùng vị trí làm key là đủ.
          <li key={i} className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
            <Input id={`${uid}-${i}-title`} label={`Tiêu đề ${i + 1}`} value={h.title} onChange={(e) => update(i, { title: e.target.value })} />
            <TextArea id={`${uid}-${i}-text`} label={`Nội dung ${i + 1}`} value={h.text} onChange={(e) => update(i, { text: e.target.value })} />
            <div>
              <Button variant="danger" onClick={() => onChange((cur) => cur.filter((_, j) => j !== i))}>
                Xóa điểm nổi bật {i + 1}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Button variant="secondary" className="self-start" onClick={() => onChange((cur) => [...cur, { title: '', text: '' }])}>
        Thêm điểm nổi bật
      </Button>
    </div>
  );
}
