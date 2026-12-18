import { useCallback, useEffect, useState } from 'react';

export const NOTIFICATION_MUTE_STORAGE_KEY = 'oa_notif_toast_mute';
export const NOTIFICATION_MUTE_EVENT = 'oa:notif-mute-changed';

export type NotificationMutePreset =
  | '15m'
  | '1h'
  | '8h'
  | '24h'
  | 'forever'
  | 'off';

export type NotificationMuteState =
  | { mode: 'off' }
  | { mode: 'forever' }
  | {
      mode: 'until';
      until: number;
      preset?: Exclude<NotificationMutePreset, 'forever' | 'off'>;
    };

export const MUTE_DURATION_MS: Record<
  Exclude<NotificationMutePreset, 'forever' | 'off'>,
  number
> = {
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '8h': 8 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
};

export const NOTIFICATION_MUTE_OPTIONS: ReadonlyArray<{
  preset: NotificationMutePreset;
  label: string;
}> = [
  { preset: '15m', label: 'Trong 15 phút' },
  { preset: '1h', label: 'Trong 1 giờ' },
  { preset: '8h', label: 'Trong 8 giờ' },
  { preset: '24h', label: 'Trong 24 giờ' },
  { preset: 'forever', label: 'Cho đến khi mở lại' },
  { preset: 'off', label: 'Tắt ẩn thông báo (Bật popup)' },
];

export function normalizeMuteState(
  raw: unknown,
  now = Date.now()
): NotificationMuteState {
  if (!raw || typeof raw !== 'object') {
    return { mode: 'off' };
  }
  const candidate = raw as { mode?: unknown; until?: unknown; preset?: unknown };
  if (candidate.mode === 'forever') {
    return { mode: 'forever' };
  }
  if (
    candidate.mode === 'until' &&
    typeof candidate.until === 'number' &&
    Number.isFinite(candidate.until) &&
    candidate.until > now
  ) {
    const validPreset =
      candidate.preset === '15m' ||
      candidate.preset === '1h' ||
      candidate.preset === '8h' ||
      candidate.preset === '24h'
        ? candidate.preset
        : undefined;
    return {
      mode: 'until',
      until: candidate.until,
      ...(validPreset ? { preset: validPreset } : {}),
    };
  }
  return { mode: 'off' };
}

export function readNotificationMuteState(
  now = Date.now()
): NotificationMuteState {
  if (typeof localStorage === 'undefined') {
    return { mode: 'off' };
  }
  try {
    const raw = localStorage.getItem(NOTIFICATION_MUTE_STORAGE_KEY);
    if (!raw) return { mode: 'off' };
    const parsed = JSON.parse(raw) as unknown;
    const normalized = normalizeMuteState(parsed, now);
    if (normalized.mode === 'off' && raw) {
      localStorage.removeItem(NOTIFICATION_MUTE_STORAGE_KEY);
    }
    return normalized;
  } catch {
    return { mode: 'off' };
  }
}

export function writeNotificationMuteState(state: NotificationMuteState): void {
  if (typeof localStorage !== 'undefined') {
    try {
      if (state.mode === 'off') {
        localStorage.removeItem(NOTIFICATION_MUTE_STORAGE_KEY);
      } else {
        localStorage.setItem(NOTIFICATION_MUTE_STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_MUTE_EVENT));
  }
}

export function buildMuteStateForPreset(
  preset: NotificationMutePreset,
  now = Date.now()
): NotificationMuteState {
  if (preset === 'off') return { mode: 'off' };
  if (preset === 'forever') return { mode: 'forever' };
  return { mode: 'until', until: now + MUTE_DURATION_MS[preset], preset };
}

export function applyMutePreset(
  preset: NotificationMutePreset,
  now = Date.now()
): NotificationMuteState {
  const next = buildMuteStateForPreset(preset, now);
  writeNotificationMuteState(next);
  return next;
}

export function isNotificationToastMuted(
  state?: NotificationMuteState,
  now = Date.now()
): boolean {
  const effective = state ?? readNotificationMuteState(now);
  if (effective.mode === 'forever') return true;
  if (effective.mode === 'until') return effective.until > now;
  return false;
}

export function formatMuteStatusLabel(
  state: NotificationMuteState,
  now = Date.now()
): string | null {
  if (state.mode === 'forever') {
    return 'Đang ẩn thông báo đẩy cho đến khi mở lại';
  }
  if (state.mode === 'until' && state.until > now) {
    const remainingMs = state.until - now;
    const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
    if (totalMinutes >= 60) {
      const hours = Math.floor(totalMinutes / 60);
      const mins = totalMinutes % 60;
      return mins > 0
        ? `Đang ẩn popup còn ${hours} giờ ${mins} phút`
        : `Đang ẩn popup còn ${hours} giờ`;
    }
    return `Đang ẩn popup còn ${totalMinutes} phút`;
  }
  return null;
}

export function useNotificationToastMute() {
  const [muteState, setMuteState] = useState<NotificationMuteState>(() =>
    readNotificationMuteState()
  );

  const syncFromStorage = useCallback(() => {
    setMuteState(readNotificationMuteState());
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === NOTIFICATION_MUTE_STORAGE_KEY) {
        syncFromStorage();
      }
    };

    window.addEventListener(NOTIFICATION_MUTE_EVENT, syncFromStorage);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(NOTIFICATION_MUTE_EVENT, syncFromStorage);
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncFromStorage]);

  useEffect(() => {
    if (muteState.mode !== 'until') return;
    const delay = Math.max(250, muteState.until - Date.now() + 50);
    const timerId = window.setTimeout(() => {
      writeNotificationMuteState({ mode: 'off' });
      setMuteState({ mode: 'off' });
    }, Math.min(delay, 2147483647));

    return () => window.clearTimeout(timerId);
  }, [muteState]);

  const setPreset = useCallback((preset: NotificationMutePreset) => {
    const next = applyMutePreset(preset);
    setMuteState(next);
    return next;
  }, []);

  const isMuted = isNotificationToastMuted(muteState);
  const statusLabel = formatMuteStatusLabel(muteState);

  return {
    muteState,
    isMuted,
    statusLabel,
    setPreset,
  };
}
