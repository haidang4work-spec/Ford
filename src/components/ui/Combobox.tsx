'use client';

import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { stripDiacritics } from '@/lib/text';

export interface ComboboxOption {
  id: string;
  label: string;
}

interface Props {
  label: string;
  value: string;
  options: ComboboxOption[];
  /** Gõ tự do. */
  onInputChange: (text: string) => void;
  /** Chọn một gợi ý (chạm, hoặc phím mũi tên + Enter). */
  onSelect: (option: ComboboxOption) => void;
  id?: string;
  placeholder?: string;
  hint?: string;
  /** Số gợi ý tối đa hiện cùng lúc. */
  limit?: number;
}

/** Bỏ dấu, chữ thường, bỏ khoảng trắng: "Anh Minh – 0912 345" khớp "anh minh", "0912345". */
const compact = (s: string) => stripDiacritics(s).toLowerCase().replace(/\s+/g, '');

/**
 * Ô nhập có gợi ý (mẫu combobox của WAI-ARIA): gõ để lọc, ↑/↓ chọn gợi ý, Enter lấy gợi ý đang chọn,
 * Escape đóng danh sách. Gõ tự do vẫn được: giá trị là chữ trong ô.
 */
export function Combobox({ label, value, options, onInputChange, onSelect, id, placeholder, hint, limit = 8 }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const listId = `${inputId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const matches = useMemo(() => {
    const q = compact(value);
    return (q ? options.filter((o) => compact(o.label).includes(q)) : options).slice(0, limit);
  }, [options, value, limit]);
  const expanded = open && matches.length > 0;
  const optionId = (i: number) => `${inputId}-opt-${i}`;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function pick(option: ComboboxOption) {
    onSelect(option);
    close();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setOpen(true);
        setActive((i) => (matches.length === 0 ? -1 : Math.min(i + 1, matches.length - 1)));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setOpen(true);
        setActive((i) => (i <= 0 ? matches.length - 1 : i - 1));
        break;
      case 'Enter':
        if (expanded && active >= 0 && matches[active]) {
          e.preventDefault();
          pick(matches[active]);
        }
        break;
      case 'Escape':
        if (expanded) {
          e.preventDefault();
          close();
        }
        break;
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-gray-800">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            onInputChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={close}
          onKeyDown={onKeyDown}
          className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30 disabled:bg-gray-100"
        />
        <ul
          id={listId}
          role="listbox"
          aria-label="Gợi ý"
          hidden={!expanded}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          {matches.map((o, i) => (
            <li
              key={o.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              // Giữ focus ở ô nhập để onBlur không đóng danh sách trước khi nhận cú chạm.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              onMouseEnter={() => setActive(i)}
              className={`flex min-h-11 cursor-pointer items-center px-3 text-base text-gray-900 ${
                i === active ? 'bg-gray-100' : ''
              }`}
            >
              {o.label}
            </li>
          ))}
        </ul>
      </div>
      {hint && <p className="text-sm text-gray-500">{hint}</p>}
    </div>
  );
}
