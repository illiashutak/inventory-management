"use client";

import { useEffect, useState } from "react";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "UAH" | "PLN" | "CAD";
export const CURRENCY_OPTIONS: CurrencyCode[] = [
  "USD",
  "EUR",
  "GBP",
  "UAH",
  "PLN",
  "CAD",
];

export const TIMEZONE_OPTIONS = [
  "UTC",
  "Europe/Kyiv",
  "Europe/Warsaw",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Tokyo",
] as const;
export type Timezone = (typeof TIMEZONE_OPTIONS)[number];

export interface WorkspacePrefs {
  workspaceName: string;
  currency: CurrencyCode;
  timezone: Timezone;
  lowStockThreshold: number;
  profileName: string;
  profileEmail: string;
  profileRole: string;
}

export const DEFAULT_WORKSPACE_PREFS: WorkspacePrefs = {
  workspaceName: "Stockpile",
  currency: "USD",
  timezone: "UTC",
  lowStockThreshold: 10,
  profileName: "Illia Shutak",
  profileEmail: "illia.shutak@gmail.com",
  profileRole: "Warehouse Manager",
};

const STORAGE_KEY = "stockpile.workspace-prefs.v1";
const EVENT_NAME = "stockpile:workspace-prefs-changed";

let currentPrefs: WorkspacePrefs = DEFAULT_WORKSPACE_PREFS;

function readFromStorage(): WorkspacePrefs {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE_PREFS;
    const parsed = JSON.parse(raw) as Partial<WorkspacePrefs>;
    return { ...DEFAULT_WORKSPACE_PREFS, ...parsed };
  } catch {
    return DEFAULT_WORKSPACE_PREFS;
  }
}

if (typeof window !== "undefined") {
  currentPrefs = readFromStorage();
}

export function getWorkspacePrefs(): WorkspacePrefs {
  return currentPrefs;
}

export function saveWorkspacePrefs(prefs: WorkspacePrefs): void {
  if (typeof window === "undefined") return;
  currentPrefs = prefs;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function useWorkspacePrefs(): [
  WorkspacePrefs,
  (next: WorkspacePrefs) => void,
] {
  const [prefs, setPrefsState] = useState<WorkspacePrefs>(
    DEFAULT_WORKSPACE_PREFS,
  );

  useEffect(() => {
    const fresh = readFromStorage();
    currentPrefs = fresh;
    setPrefsState(fresh);
    const onChange = () => {
      const next = readFromStorage();
      currentPrefs = next;
      setPrefsState(next);
    };
    window.addEventListener(EVENT_NAME, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT_NAME, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const setPrefs = (next: WorkspacePrefs) => {
    setPrefsState(next);
    saveWorkspacePrefs(next);
  };

  return [prefs, setPrefs];
}

export function useCurrency(): CurrencyCode {
  const [prefs] = useWorkspacePrefs();
  return prefs.currency;
}

export function useTimezone(): Timezone {
  const [prefs] = useWorkspacePrefs();
  return prefs.timezone;
}
