import React, { useEffect, useRef, useState } from 'react';
import { formatCountdown, getRemainingMs } from '@/lib/time';
import { Clock } from 'lucide-react';

export interface CountdownTimerProps {
  targetTime: string;
  label?: string;
  onZero?: () => void;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  className?: string;
  autoRefetchDelayMs?: number;
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  targetTime,
  label,
  onZero,
  size = 'md',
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
    ? 'text-vermilion'
    : 'text-ink';

  const iconToneClass = isZero
    ? 'text-muted'
    : isUrgent
    ? 'text-vermilion'
    : 'text-muted';

  const timeString =
    days > 0
      ? `${days}d ${hours.toString().padStart(2, '0')}:${minutes
          .toString()
          .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      : formatted;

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
