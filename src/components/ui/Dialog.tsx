'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** 'sheet': trượt từ đáy trên điện thoại. */
  variant?: 'center' | 'sheet';
}

export function Dialog({ open, onClose, title, children, variant = 'center' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const position =
    variant === 'sheet'
      ? 'mx-0 mb-0 mt-auto w-full max-w-none rounded-b-none md:m-auto md:max-w-md md:rounded-2xl'
      : 'm-auto w-[calc(100%-2rem)] max-w-md';

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className={`${position} rounded-2xl bg-white p-0 text-gray-900 shadow-xl backdrop:bg-black/40`}
    >
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="flex size-11 items-center justify-center rounded-lg text-2xl text-gray-500 hover:bg-gray-100"
        >
          ×
        </button>
      </div>
      <div className="p-4">{children}</div>
    </dialog>
  );
}
