import { create } from 'zustand';

interface SettingsState {
  periodType: 'quarterly' | 'annual';
  trailingN: number;
  theme: 'light' | 'dark';
  setPeriodType: (type: 'quarterly' | 'annual') => void;
  setTrailingN: (n: number) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  periodType: 'quarterly',
  trailingN: 8,
  theme: 'dark',
  setPeriodType: (periodType) => {
    set({ periodType });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ periodType });
    }
  },
  setTrailingN: (trailingN) => {
    set({ trailingN });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ trailingN });
    }
  },
  setTheme: (theme) => {
    set({ theme });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ theme });
    }
    document.documentElement.classList.toggle('dark', theme === 'dark');
  },
  loadSettings: async () => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const res = await chrome.storage.local.get(['periodType', 'trailingN', 'theme']);
      const pt = (res.periodType as 'quarterly' | 'annual') || 'quarterly';
      const tn = (res.trailingN as number) || 8;
      const th = (res.theme as 'light' | 'dark') || 'dark';
      set({ periodType: pt, trailingN: tn, theme: th });
      document.documentElement.classList.toggle('dark', th === 'dark');
    }
  },
}));
