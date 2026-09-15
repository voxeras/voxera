import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const inputVariants = cva(
  'flex w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 focus-visible:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:focus-visible:ring-indigo-400/40 dark:focus-visible:border-indigo-500',
  {
    variants: {
      variant: {
        default: '',
        error: 'border-red-500 focus-visible:ring-red-500 dark:border-red-500 dark:focus-visible:ring-red-400',
      },
      size: {
        sm: 'h-8 px-3 py-1',
        md: 'h-10 px-3 py-2',
        lg: 'h-12 px-4 py-3',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {
  label?: string;
  error?: string;
  hint?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    { className, variant, size, label, error, hint, helperText, leftIcon, rightIcon, fullWidth, id, ...props },
    ref
  ) => {
    const inputId = id || React.useId();
    const hintId = `${inputId}-hint`;
    const errorId = `${inputId}-error`;

    const isError = variant === 'error' || !!error;
    const finalVariant = isError ? 'error' : variant;

    return (
      <div className={cn('flex flex-col gap-1.5', fullWidth && 'w-full', className)}>
            {label && (
          <label htmlFor={inputId} className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            className={cn(
              inputVariants({ variant: finalVariant, size }),
              leftIcon && 'pl-10',
              rightIcon && 'pr-10'
            )}
            aria-invalid={isError}
            aria-describedby={
              cn(
                error && errorId,
                hint && hintId
              ) || undefined
            }
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500">
              {rightIcon}
            </div>
          )}
        </div>
        {(helperText || hint) && !error && (
          <p id={hintId} className="text-sm text-slate-500 dark:text-slate-400">
            {helperText || hint}
          </p>
        )}
        {error && (
          <p id={errorId} className="text-sm font-medium text-red-500 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export { Input, inputVariants };
