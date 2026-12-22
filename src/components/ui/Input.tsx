import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className = '', ...props }: Props) {
  const inputId = id ?? props.name;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-gray-800">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={`min-h-11 w-full rounded-lg border bg-white px-3 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30 disabled:bg-gray-100 ${
          error ? 'border-red-500' : 'border-gray-300'
        } ${className}`}
        {...props}
      />
      {hint && !error && <p className="text-sm text-gray-500">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
}

export function TextArea({ label, hint, id, className = '', rows = 3, ...props }: TextAreaProps) {
  const inputId = id ?? props.name;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-gray-800">
        {label}
      </label>
      <textarea
        id={inputId}
        rows={rows}
        className={`min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus:border-ford focus:outline-2 focus:outline-ford/30 disabled:bg-gray-100 ${className}`}
        {...props}
      />
      {hint && <p className="text-sm text-gray-500">{hint}</p>}
    </div>
  );
}
