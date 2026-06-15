'use client';

import { useEffect, useState } from 'react';
import type { NotificationType } from './api';

export const NOTIFY_REFRESH_EVENT = 'inventory:notify-refresh';

export function triggerNotificationsRefresh(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(NOTIFY_REFRESH_EVENT));
}

export type NotificationChannel =
  | 'products'
  | 'categories'
  | 'inbound'
  | 'outbound'
  | 'lowStock'
  | 'restocked'
  | 'system';

export interface NotificationPrefs {
  channels: Record<NotificationChannel, boolean>;
  desktop: boolean;
  sound: boolean;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  channels: {
    products: true,
    categories: true,
    inbound: true,
    outbound: true,
    lowStock: true,
    restocked: true,
    system: true,
  },
  desktop: false,
  sound: false,
};

export const CHANNEL_TYPES: Record<NotificationChannel, NotificationType[]> = {
  products: ['PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_DELETED'],
  categories: ['CATEGORY_CREATED', 'CATEGORY_DELETED'],
  inbound: ['INBOUND'],
  outbound: ['OUTBOUND'],
  lowStock: ['LOW_STOCK', 'OUT_OF_STOCK'],
  restocked: ['RESTOCKED'],
  system: ['SYSTEM'],
};

const TYPE_TO_CHANNEL = (() => {
  const map = {} as Record<NotificationType, NotificationChannel>;
  (Object.entries(CHANNEL_TYPES) as [NotificationChannel, NotificationType[]][]).forEach(
    ([channel, types]) => {
      types.forEach((t) => {
        map[t] = channel;
      });
    },
  );
  return map;
})();

export function channelForType(type: NotificationType): NotificationChannel {
  return TYPE_TO_CHANNEL[type];
}

export function isTypeEnabled(type: NotificationType, prefs: NotificationPrefs): boolean {
  const channel = channelForType(type);
  return prefs.channels[channel] ?? true;
}

const STORAGE_KEY = 'stockpile.notification-prefs.v1';
const EVENT_NAME = 'stockpile:notification-prefs-changed';

function readFromStorage(): NotificationPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      channels: { ...DEFAULT_PREFS.channels, ...(parsed.channels ?? {}) },
      desktop: parsed.desktop ?? DEFAULT_PREFS.desktop,
      sound: parsed.sound ?? DEFAULT_PREFS.sound,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function loadPrefs(): NotificationPrefs {
  return readFromStorage();
}

export function savePrefs(prefs: NotificationPrefs): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function useNotificationPrefs(): [NotificationPrefs, (next: NotificationPrefs) => void] {
  const [prefs, setPrefsState] = useState<NotificationPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    setPrefsState(readFromStorage());
    const onChange = () => setPrefsState(readFromStorage());
    window.addEventListener(EVENT_NAME, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(EVENT_NAME, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  const setPrefs = (next: NotificationPrefs) => {
    setPrefsState(next);
    savePrefs(next);
  };

  return [prefs, setPrefs];
}

export async function ensureDesktopPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function fireDesktopNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, icon: '/favicon.ico' });
  } catch {
    // ignore
  }
}

let audioCtx: AudioContext | null = null;

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();

    const ctx = audioCtx;
    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.05);
    };
    playTone(880, 0, 0.18);
    playTone(1175, 0.09, 0.22);
  } catch {
    // ignore — audio is best-effort
  }
}
