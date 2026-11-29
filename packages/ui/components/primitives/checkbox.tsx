import * as React from 'react';
import { cn } from '../../utils/cn';
import { UiText } from '../ui-text';

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
  error?: boolean | string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, error, id, disabled, ...props }, ref) => {
    const inputId = id || React.useId();
    const hasError = Boolean(error);

    return (
      <div className="flex items-start gap-2.5">
        <div className="flex h-5 items-center">
          <input
            id={inputId}
            type="checkbox"
            ref={ref}
            disabled={disabled}
            className={cn(
              'h-4 w-4 rounded border text-primary-600 transition duration-150',
              'focus:ring-2 focus:ring-primary-500 focus:ring-offset-1',
              'disabled:cursor-not-allowed disabled:opacity-50',
              'dark:bg-slate-900 dark:border-slate-700 dark:checked:bg-primary-600',
              hasError
                ? 'border-error-500 focus:ring-error-500'
                : 'border-slate-300 dark:border-slate-700',
              className
            )}
            {...props}
          />
        </div>
        {(label || description) && (
          <div className="flex flex-col text-sm">
            {label && (
              <label
                htmlFor={inputId}
                className={cn(
                  'font-medium select-none cursor-pointer',
                  disabled ? 'cursor-not-allowed opacity-60 text-slate-400' : 'text-slate-900 dark:text-slate-100'
                )}
              >
                <UiText v={label} />
              </label>
            )}
            {description && (
              <span className="text-xs text-slate-500 dark:text-slate-400"><UiText v={description} /></span>
            )}
            {typeof error === 'string' && (
              <span className="text-xs text-error-600 dark:text-error-400 mt-0.5">{error}</span>
            )}
          </div>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';
