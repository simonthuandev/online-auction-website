import React, { useEffect, useRef, useState } from 'react';
import { formatCountdown, getRemainingMs } from '@/lib/time';
import { Clock } from 'lucide-react';

export interface CountdownTimerProps {
  targetTime: string;
  label?: string;
  onZero?: () => void;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'overlay' | 'hero-blocks';
  showIcon?: boolean;
  className?: string;
  autoRefetchDelayMs?: number;
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  targetTime,
  label,
  onZero,
  size = 'md',
  variant = 'default',
  showIcon = true,
  className = '',
  autoRefetchDelayMs = 1500,
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    getRemainingMs(targetTime)
  );
  const [prevTargetTime, setPrevTargetTime] = useState(targetTime);
  const onZeroRef = useRef(onZero);

  useEffect(() => {
    onZeroRef.current = onZero;
  }, [onZero]);

  if (targetTime !== prevTargetTime) {
    setPrevTargetTime(targetTime);
    setRemainingMs(getRemainingMs(targetTime));
  }

  useEffect(() => {
    const retryTimers: Array<ReturnType<typeof setTimeout>> = [];
    let zeroScheduled = false;

    const scheduleZeroRefetches = () => {
      if (zeroScheduled) return;
      zeroScheduled = true;

      // Retry briefly (1.5s, 3.5s, 6.5s by default) in case client/server clocks
      // or scheduler tick lag slightly behind 00:00:00. Cleaned up on status/target change.
      const delays = [
        autoRefetchDelayMs,
        autoRefetchDelayMs + 2000,
        autoRefetchDelayMs + 5000,
      ];
      for (const delay of delays) {
        const timerId = setTimeout(() => {
          onZeroRef.current?.();
        }, delay);
        retryTimers.push(timerId);
      }
    };

    if (getRemainingMs(targetTime) <= 0) {
      scheduleZeroRefetches();
      return () => {
        retryTimers.forEach(clearTimeout);
      };
    }

    const interval = setInterval(() => {
      const remaining = getRemainingMs(targetTime);
      setRemainingMs(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        scheduleZeroRefetches();
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      retryTimers.forEach(clearTimeout);
    };
  }, [targetTime, autoRefetchDelayMs]);

  const { formatted, days, hours, minutes, seconds } =
    formatCountdown(remainingMs);
  const isZero = remainingMs <= 0;
  const isUrgent = remainingMs > 0 && remainingMs < 60_000;

  const sizeClasses = {
    sm: {
      container: 'text-xs gap-1',
      icon: 'h-3.5 w-3.5',
      value: 'text-xs font-semibold',
    },
    md: {
      container: 'text-sm gap-1.5',
      icon: 'h-4 w-4',
      value: 'text-base font-bold',
    },
    lg: {
      container: 'text-base gap-2',
      icon: 'h-4 w-4',
      value: 'text-xl sm:text-2xl font-bold',
    },
  }[size];

  const toneClass = isZero
    ? 'text-muted'
    : isUrgent
    ? 'text-danger-strong'
    : 'text-ink';

  const iconToneClass = isZero
    ? 'text-muted'
    : isUrgent
    ? 'text-danger-strong'
    : 'text-muted';

  const timeString =
    days > 0
      ? `${days}d ${hours.toString().padStart(2, '0')}:${minutes
          .toString()
          .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      : formatted;

  if (variant === 'overlay') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold shadow-xs ${
          isZero
            ? 'bg-slate-800/85 text-slate-200'
            : isUrgent
            ? 'bg-danger-strong/95 text-white'
            : 'bg-slate-900/85 text-white'
        } ${className}`}
        role="timer"
        aria-label={label ?? 'Thời gian đếm ngược'}
      >
        {showIcon && <Clock className="h-3.5 w-3.5 stroke-[2] shrink-0" />}
        <span className="num">{isZero ? '00:00:00' : timeString}</span>
      </div>
    );
  }

  if (variant === 'hero-blocks') {
    const pad = (n: number) => n.toString().padStart(2, '0');
    const blocks = [
      ...(days > 0 ? [{ val: String(days), unit: 'Ngày' }] : []),
      { val: isZero ? '00' : pad(hours), unit: 'Giờ' },
      { val: isZero ? '00' : pad(minutes), unit: 'Phút' },
      { val: isZero ? '00' : pad(seconds), unit: 'Giây' },
    ];

    return (
      <div
        className={`inline-flex items-center justify-center gap-2 sm:gap-3 ${className}`}
        role="timer"
        aria-label={label ?? 'Thời gian đếm ngược'}
      >
        {blocks.map((block, idx) => (
          <React.Fragment key={block.unit}>
            {idx > 0 && (
              <span
                className={`num text-2xl sm:text-3xl font-extrabold -mt-4 ${
                  isUrgent ? 'text-danger-strong' : 'text-ink'
                }`}
                aria-hidden="true"
              >
                :
              </span>
            )}
            <div className="flex flex-col items-center min-w-[3.25rem]">
              <span
                className={`num text-2xl sm:text-3xl font-extrabold leading-none ${
                  isZero
                    ? 'text-muted'
                    : isUrgent
                    ? 'text-danger-strong'
                    : 'text-ink'
                }`}
              >
                {block.val}
              </span>
              <span className="text-xs font-medium text-muted mt-1">
                {block.unit}
              </span>
            </div>
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center ${sizeClasses.container} ${toneClass} ${className}`}
      role="timer"
      aria-label={label ?? 'Thời gian đếm ngược'}
    >
      {showIcon && (
        <Clock className={`${sizeClasses.icon} ${iconToneClass} stroke-[1.5] shrink-0`} />
      )}

      {label && <span className="text-xs text-muted font-sans">{label}</span>}

      <span className={`num ${sizeClasses.value}`}>
        {isZero ? '00:00:00' : timeString}
      </span>
    </div>
  );
};
