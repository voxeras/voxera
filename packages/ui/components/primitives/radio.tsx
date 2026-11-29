import * as React from 'react';
import { cn } from '../../utils/cn';
import { UiText } from '../ui-text';

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  label?: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: RadioOption[];
  className?: string;
  disabled?: boolean;
  error?: boolean | string;
}

export function RadioGroup({
  label,
  name,
  value: controlledValue,
  defaultValue,
  onChange,
  options,
  className,
  disabled,
  error,
}: RadioGroupProps) {
  const [internalValue, setInternalValue] = React.useState<string>(defaultValue || '');
  const isControlled = controlledValue !== undefined;
  const activeValue = isControlled ? controlledValue : internalValue;

  const handleChange = (val: string) => {
    if (!isControlled) {
      setInternalValue(val);
    }
    onChange?.(val);
  };

  return (
    <div className={cn('flex flex-col gap-2.5', className)} role="radiogroup">
      {label && (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      {options.map((opt) => {
        const isChecked = activeValue === opt.value;
        const isDisabled = disabled || opt.disabled;
        const optId = `${name}-${opt.value}`;

        return (
          <div key={opt.value} className="flex items-start gap-2.5">
            <div className="flex h-5 items-center">
              <input
                id={optId}
                name={name}
                type="radio"
                value={opt.value}
                checked={isChecked}
                disabled={isDisabled}
                onChange={() => handleChange(opt.value)}
                className={cn(
                  'h-4 w-4 border-slate-300 text-primary-600 focus:ring-2 focus:ring-primary-500 focus:ring-offset-1',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                  'dark:bg-slate-900 dark:border-slate-700 dark:checked:bg-primary-600',
                  error ? 'border-error-500' : ''
                )}
              />
            </div>
            <div className="flex flex-col text-sm">
              <label
                htmlFor={optId}
                className={cn(
                  'font-medium select-none cursor-pointer',
                  isDisabled ? 'cursor-not-allowed opacity-60 text-slate-400' : 'text-slate-900 dark:text-slate-100'
                )}
              >
                <UiText v={opt.label} />
              </label>
              {opt.description && (
                <span className="text-xs text-slate-500 dark:text-slate-400">{opt.description}</span>
              )}
            </div>
          </div>
        );
      })}
      {typeof error === 'string' && (
        <span className="text-xs text-error-600 dark:text-error-400 mt-1">{error}</span>
      )}
    </div>
  );
}
