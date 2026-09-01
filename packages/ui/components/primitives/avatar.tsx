import * as React from 'react';
import { cn } from '../../utils/cn';

export interface AvatarProps {
  src?: string | null;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'square';
  badge?: React.ReactNode;
  className?: string;
}

export function Avatar({
  src,
  name = 'User',
  size = 'md',
  shape = 'circle',
  badge,
  className,
}: AvatarProps) {
  const [imageError, setImageError] = React.useState(false);

  const initials = React.useMemo(() => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [name]);

  const sizeClasses = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
    xl: 'h-16 w-16 text-lg',
  };

  const roundedClasses = shape === 'circle' ? 'rounded-full' : 'rounded-lg';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center overflow-hidden font-semibold uppercase select-none',
          'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-black/5 dark:border-white/5',
          sizeClasses[size],
          roundedClasses,
          className
        )}
      >
        {src && !imageError ? (
          <img
            src={src}
            alt={name}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {badge && (
        <div className="absolute -bottom-0.5 -right-0.5 z-10">{badge}</div>
      )}
    </div>
  );
}
