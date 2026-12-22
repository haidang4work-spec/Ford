'use client';

import { useId } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface Props {
  promotions: string[];
  onChange: (update: (current: string[]) => string[]) => void;
}

/** Khuyến mãi công khai, hiện trên trang xe và trang chủ. Dòng trống bị bỏ khi lưu. */
export function PromotionsEditor({ promotions, onChange }: Props) {
  const uid = useId();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-600">Khách xem được trên trang web. Quà tặng in trong báo giá chọn ở mục “Quà tặng mặc định”.</p>
      {promotions.length === 0 && <p className="text-sm text-gray-500">Chưa có khuyến mãi nào.</p>}
      <ul className="flex flex-col gap-3">
        {promotions.map((p, i) => (
          // Ô nhập có kiểm soát, không giữ trạng thái riêng: dùng vị trí làm key là đủ.
          <li key={i} className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                id={`${uid}-${i}`}
                label={`Khuyến mãi ${i + 1}`}
                value={p}
                onChange={(e) => {
                  const value = e.target.value;
                  onChange((cur) => cur.map((x, j) => (j === i ? value : x)));
                }}
              />
            </div>
            <Button variant="ghost" aria-label={`Xóa khuyến mãi ${i + 1}`} onClick={() => onChange((cur) => cur.filter((_, j) => j !== i))}>
              Xóa
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="secondary" className="self-start" onClick={() => onChange((cur) => [...cur, ''])}>
        Thêm khuyến mãi
      </Button>
    </div>
  );
}
