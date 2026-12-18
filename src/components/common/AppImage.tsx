import React, { useState } from 'react';
import { ImageOff, User as UserIcon } from 'lucide-react';

export interface AppImageProps {
  src?: string | null;
  alt: string;
  variant?: 'product' | 'avatar';
  fallbackText?: string;
  fallbackIcon?: React.ReactNode;
  className?: string;
  containerClassName?: string;
  loading?: 'eager' | 'lazy';
}

/**
 * Defensive image component with null/empty-URL and onError fallbacks.
 * Derives error state from comparing failedSrc with normalizedSrc (no effect-based setState).
 */
export const AppImage: React.FC<AppImageProps> = ({
  src,
  alt,
  variant = 'product',
  fallbackText,
  fallbackIcon,
  className = '',
  containerClassName = '',
  loading = 'lazy',
}) => {
  const normalizedSrc =
    typeof src === 'string' && src.trim().length > 0 ? src.trim() : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const showFallback = !normalizedSrc || failedSrc === normalizedSrc;

  if (showFallback) {
    const initial = fallbackText?.trim().charAt(0).toUpperCase();

    return (
      <div
        className={`flex items-center justify-center bg-stone text-muted select-none ${containerClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        {fallbackIcon ? (
          fallbackIcon
        ) : variant === 'avatar' ? (
          initial ? (
            <span className="text-xs font-semibold text-ink">{initial}</span>
          ) : (
            <UserIcon className="w-4 h-4 stroke-[1.5]" />
          )
        ) : (
          <ImageOff className="w-6 h-6 stroke-[1.5] text-muted" />
        )}
      </div>
    );
  }

  if (containerClassName.trim().length > 0) {
    return (
      <div className={`overflow-hidden ${containerClassName}`}>
        <img
          src={normalizedSrc}
          alt={alt}
          loading={loading}
          onError={() => setFailedSrc(normalizedSrc)}
          className={`w-full h-full object-cover ${className}`}
        />
      </div>
    );
  }

  return (
    <img
      src={normalizedSrc}
      alt={alt}
      loading={loading}
      onError={() => setFailedSrc(normalizedSrc)}
      className={className}
    />
  );
};
