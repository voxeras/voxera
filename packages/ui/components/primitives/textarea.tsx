import * as React from 'react';
import { cn } from '../../utils/cn';
import { UiText } from '../ui-text';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean | string;
  helperText?: string;
  label?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, helperText, label, id, disabled, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const hasError = Boolean(error);
    const errorMessage = typeof error === 'string' ? error : undefined;

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300"
          >
            <UiText v={label} />
          </label>
        )}
        <textarea
          id={inputId}
          ref={ref}
          disabled={disabled}
          className={cn(
            'flex min-h-[80px] w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors duration-150',
            'placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500',
            'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 disabled:border-slate-200',
            'dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:border-slate-800',
            'dark:focus:ring-primary-500 dark:focus:border-primary-500 dark:disabled:bg-slate-950 dark:disabled:text-slate-600',
            hasError
              ? 'border-error-500 focus:ring-error-500 focus:border-error-500 dark:border-error-500'
              : 'border-slate-300 dark:border-slate-700',
            className
          )}
          {...props}
        />
        {(errorMessage || helperText) && (
          <p
            className={cn(
              'text-xs',
              hasError
                ? 'text-error-600 dark:text-error-400 font-medium'
                : 'text-slate-500 dark:text-slate-400'
            )}
          >
            {errorMessage || helperText}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
