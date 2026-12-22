'use client';

import { useId, useState } from 'react';
import { formatPercent, formatVnd } from '@/lib/money';
import { commitMoneyText, commitPercentText } from '@/lib/money-input';

interface FieldProps {
  label?: string;
  id?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  placeholder?: string;
  suffix?: string;
}

interface ShellProps extends FieldProps {
  inputId: string;
  text: string;
  onText: (t: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  shownError?: string;
}

function Shell({ label, inputId, text, onText, onFocus, onBlur, shownError, hint, disabled, placeholder, suffix }: ShellProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-gray-800">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={shownError ? true : undefined}
          onChange={(e) => onText(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          className={`min-h-11 w-full rounded-lg border bg-white px-3 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30 disabled:bg-gray-100 ${
            suffix ? 'pr-10' : ''
          } ${shownError ? 'border-red-500' : 'border-gray-300'}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">{suffix}</span>
        )}
      </div>
      {hint && !shownError && <p className="text-sm text-gray-500">{hint}</p>}
      {shownError && (
        <p role="alert" className="text-sm text-red-600">
          {shownError}
        </p>
      )}
    </div>
  );
}

interface MoneyProps extends FieldProps {
  value: number | null;
  onChange: (v: number | null) => void;
}

/** Ô tiền VND: hiện `1.699.000.000` khi không focus, nhận gõ tắt ("900tr") và chuẩn hóa khi rời ô. */
export function MoneyInput({ value, onChange, id, error, ...rest }: MoneyProps) {
  const autoId = useId();
  const [draft, setDraft] = useState<string | null>(null); // null = không đang gõ
  const [localError, setLocalError] = useState<string | null>(null);
  const shown = draft ?? (value === null ? '' : formatVnd(value));

  function commit() {
    if (draft === null) return;
    const res = commitMoneyText(draft, value);
    setLocalError(res.error);
    if (!res.error && res.value !== value) onChange(res.value);
    setDraft(null);
  }

  return (
    <Shell
      {...rest}
      inputId={id ?? autoId}
      text={shown}
      onText={(t) => {
        setDraft(t);
        setLocalError(null);
      }}
      onFocus={() => setDraft(value === null ? '' : String(value))}
      onBlur={commit}
      shownError={localError ?? error}
    />
  );
}

interface PercentProps extends FieldProps {
  value: number;
  onChange: (rate: number) => void;
}

/** Ô phần trăm: giá trị là tỷ lệ thập phân (0,12 hiển thị "12"). */
export function PercentInput({ value, onChange, id, error, ...rest }: PercentProps) {
  const autoId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const shown = draft ?? formatPercent(value);

  function commit() {
    if (draft === null) return;
    const res = commitPercentText(draft, value);
    setLocalError(res.error);
    if (!res.error && res.value !== value) onChange(res.value);
    setDraft(null);
  }

  return (
    <Shell
      suffix="%"
      {...rest}
      inputId={id ?? autoId}
      text={shown}
      onText={(t) => {
        setDraft(t);
        setLocalError(null);
      }}
      onFocus={() => setDraft(formatPercent(value))}
      onBlur={commit}
      shownError={localError ?? error}
    />
  );
}
