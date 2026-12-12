import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as api from '../services/apiClient';
import { UserPreferences } from '../types';

export type TextSize = 'A' | 'A+' | 'A++';
export type Language = 'en' | 'hi';
export type ThemeMode = 'light' | 'dark' | 'system';
export type WeightUnit = 'kg' | 'lbs';
export type SugarUnit = 'mg/dL' | 'mmol/L';
export type DefaultVitalTab = 'bp' | 'sugar' | 'weight';

const EXTRA_PREFS_STORAGE_KEY = 'fht_user_prefs_v2';

interface StoredExtraPrefs {
  voiceInputEnabled: boolean;
  reducedMotion: boolean;
  redZoneAlertsEnabled: boolean;
  confirmUnusualReadings: boolean;
  reminderMorning: string;
  reminderEvening: string;
  weightUnit: WeightUnit;
  sugarUnit: SugarUnit;
  defaultVitalTab: DefaultVitalTab;
}

const DEFAULT_EXTRA_PREFS: StoredExtraPrefs = {
  voiceInputEnabled: true,
  reducedMotion: false,
  redZoneAlertsEnabled: true,
  confirmUnusualReadings: true,
  reminderMorning: '08:30',
  reminderEvening: '20:30',
  weightUnit: 'kg',
  sugarUnit: 'mg/dL',
  defaultVitalTab: 'bp',
};

function readStoredExtraPrefs(): StoredExtraPrefs {
  try {
    const raw = localStorage.getItem(EXTRA_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_EXTRA_PREFS;
    const parsed = JSON.parse(raw);
    return {
      voiceInputEnabled:
        typeof parsed.voiceInputEnabled === 'boolean'
          ? parsed.voiceInputEnabled
          : DEFAULT_EXTRA_PREFS.voiceInputEnabled,
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean'
          ? parsed.reducedMotion
          : DEFAULT_EXTRA_PREFS.reducedMotion,
      redZoneAlertsEnabled:
        typeof parsed.redZoneAlertsEnabled === 'boolean'
          ? parsed.redZoneAlertsEnabled
          : DEFAULT_EXTRA_PREFS.redZoneAlertsEnabled,
      confirmUnusualReadings:
        typeof parsed.confirmUnusualReadings === 'boolean'
          ? parsed.confirmUnusualReadings
          : DEFAULT_EXTRA_PREFS.confirmUnusualReadings,
      reminderMorning:
        typeof parsed.reminderMorning === 'string' && parsed.reminderMorning
          ? parsed.reminderMorning
          : DEFAULT_EXTRA_PREFS.reminderMorning,
      reminderEvening:
        typeof parsed.reminderEvening === 'string' && parsed.reminderEvening
          ? parsed.reminderEvening
          : DEFAULT_EXTRA_PREFS.reminderEvening,
      weightUnit: parsed.weightUnit === 'lbs' ? 'lbs' : 'kg',
      sugarUnit: parsed.sugarUnit === 'mmol/L' ? 'mmol/L' : 'mg/dL',
      defaultVitalTab:
        parsed.defaultVitalTab === 'sugar' || parsed.defaultVitalTab === 'weight'
          ? parsed.defaultVitalTab
          : 'bp',
    };
  } catch {
    return DEFAULT_EXTRA_PREFS;
  }
}

interface PreferencesContextType {
  textSize: TextSize;
  setTextSize: (size: TextSize) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  voiceInputEnabled: boolean;
  setVoiceInputEnabled: (enabled: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
  redZoneAlertsEnabled: boolean;
  setRedZoneAlertsEnabled: (enabled: boolean) => void;
  confirmUnusualReadings: boolean;
  setConfirmUnusualReadings: (enabled: boolean) => void;
  reminderMorning: string;
  setReminderMorning: (time: string) => void;
  reminderEvening: string;
  setReminderEvening: (time: string) => void;
  weightUnit: WeightUnit;
  setWeightUnit: (unit: WeightUnit) => void;
  sugarUnit: SugarUnit;
  setSugarUnit: (unit: SugarUnit) => void;
  defaultVitalTab: DefaultVitalTab;
  setDefaultVitalTab: (tab: DefaultVitalTab) => void;
  hydrateFromServer: (prefs?: UserPreferences | null) => void;
  t: (key: string) => string;
}

const DICTIONARY: Record<string, { en: string; hi: string }> = {
  // App
  appName: { en: 'Family Health Tracker', hi: 'फैमिली हेल्थ ट्रैकर' },
  tagline: {
    en: "Keep your family's health in one place",
    hi: 'अपने पूरे परिवार का स्वास्थ्य एक जगह रखें',
  },
  disclaimer: {
    en: 'For tracking only. Not medical advice.',
    hi: 'केवल रिकॉर्ड रखने के लिए। यह डॉक्टरी सलाह नहीं है।',
  },

  // Navigation
  home: { en: 'Home', hi: 'मुख्य पृष्ठ' },
  history: { en: 'History', hi: 'इतिहास' },
  family: { en: 'Family', hi: 'परिवार' },
  me: { en: 'Me', hi: 'मेरा खाता' },
  settings: { en: 'Settings', hi: 'सेटिंग्स' },

  // Actions
  addReading: { en: 'Add Reading', hi: '+ नया माप दर्ज करें' },
  save: { en: 'Save Reading', hi: 'सुरक्षित करें' },
  cancel: { en: 'Cancel', hi: 'रद्द करें' },
  edit: { en: 'Edit', hi: 'बदलें' },
  delete: { en: 'Delete', hi: 'हटाएं' },
  done: { en: 'Done', hi: 'हो गया' },
  addAnother: { en: 'Add another', hi: 'एक और माप दर्ज करें' },
  confirmDelete: {
    en: 'Are you sure you want to delete this?',
    hi: 'क्या आप इसे वाकई हटाना चाहते हैं?',
  },
  yesDelete: { en: 'Yes, delete', hi: 'हाँ, हटा दें' },

  // Reading Types
  bp: { en: 'Blood Pressure', hi: 'रक्तचाप (BP)' },
  sugar: { en: 'Blood Sugar', hi: 'ब्लड शुगर' },
  weight: { en: 'Weight', hi: 'शरीर का वज़न' },
  pulse: { en: 'Pulse (Heart rate)', hi: 'नाड़ी की धड़कन (Pulse)' },
  upper: { en: 'Upper (Systolic)', hi: 'ऊपर का (Systolic)' },
  lower: { en: 'Lower (Diastolic)', hi: 'नीचे का (Diastolic)' },

  // Sugar Context
  fasting: { en: 'Before food (Fasting)', hi: 'खाली पेट (Fasting)' },
  after_meal: { en: 'After food', hi: 'खाने के 2 घंटे बाद' },
  random: { en: 'Anytime', hi: 'दिन में कभी भी' },

  // Status
  good: { en: 'Good', hi: 'अच्छा' },
  watch: { en: 'Watch', hi: 'ध्यान दें' },
  doctor: { en: 'See doctor', hi: 'डॉक्टर से मिलें' },

  // Voice
  sayIt: { en: 'Say it (Voice)', hi: 'बोलकर बताएं' },
  listening: { en: 'Listening... Please speak', hi: 'सुन रहे हैं... कृपया बोलें' },
  voiceHelp: {
    en: 'Say: "BP 130 over 85" or "Sugar 140"',
    hi: 'बोलें: "BP 130 over 85" या "Sugar 140"',
  },
};

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [textSize, setTextSizeState] = useState<TextSize>(() => {
    return (localStorage.getItem('fht_text_size') as TextSize) || 'A';
  });

  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('fht_language') as Language) || 'en';
  });

  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('fht_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const [extraPrefs, setExtraPrefs] = useState<StoredExtraPrefs>(() => readStoredExtraPrefs());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDarkMode = themeMode === 'system' ? systemPrefersDark : themeMode === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('fht_theme', themeMode);
  }, [isDarkMode, themeMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (extraPrefs.reducedMotion) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
  }, [extraPrefs.reducedMotion]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem('fht_theme', mode);
  }, []);

  const toggleDarkMode = useCallback(() => {
    setThemeModeState((prev) => {
      const currentlyDark = prev === 'system' ? systemPrefersDark : prev === 'dark';
      const next: ThemeMode = currentlyDark ? 'light' : 'dark';
      localStorage.setItem('fht_theme', next);
      return next;
    });
  }, [systemPrefersDark]);

  const setTextSize = useCallback((size: TextSize) => {
    setTextSizeState(size);
    localStorage.setItem('fht_text_size', size);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('fht_language', lang);
  }, []);

  const updateExtraPref = useCallback(
    <K extends keyof StoredExtraPrefs>(key: K, value: StoredExtraPrefs[K]) => {
      setExtraPrefs((prev) => {
        const next = { ...prev, [key]: value };
        try {
          localStorage.setItem(EXTRA_PREFS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota
        }
        return next;
      });
      if (api.getToken()) {
        api.updateUserPreferences({ [key]: value }).catch(() => {
          // graceful offline / demo fallback
        });
      }
    },
    []
  );

  const hydrateFromServer = useCallback((prefs?: UserPreferences | null) => {
    if (!prefs || typeof prefs !== 'object') return;
    setExtraPrefs((prev) => {
      const next: StoredExtraPrefs = {
        ...prev,
        ...(prefs.weightUnit === 'kg' || prefs.weightUnit === 'lbs'
          ? { weightUnit: prefs.weightUnit }
          : {}),
        ...(prefs.sugarUnit === 'mg/dL' || prefs.sugarUnit === 'mmol/L'
          ? { sugarUnit: prefs.sugarUnit }
          : {}),
        ...(prefs.defaultVitalTab === 'bp' ||
        prefs.defaultVitalTab === 'sugar' ||
        prefs.defaultVitalTab === 'weight'
          ? { defaultVitalTab: prefs.defaultVitalTab }
          : {}),
        ...(typeof prefs.voiceInputEnabled === 'boolean'
          ? { voiceInputEnabled: prefs.voiceInputEnabled }
          : {}),
        ...(typeof prefs.reducedMotion === 'boolean'
          ? { reducedMotion: prefs.reducedMotion }
          : {}),
        ...(typeof prefs.redZoneAlertsEnabled === 'boolean'
          ? { redZoneAlertsEnabled: prefs.redZoneAlertsEnabled }
          : {}),
        ...(typeof prefs.confirmUnusualReadings === 'boolean'
          ? { confirmUnusualReadings: prefs.confirmUnusualReadings }
          : {}),
        ...(typeof prefs.reminderMorning === 'string' && prefs.reminderMorning
          ? { reminderMorning: prefs.reminderMorning }
          : {}),
        ...(typeof prefs.reminderEvening === 'string' && prefs.reminderEvening
          ? { reminderEvening: prefs.reminderEvening }
          : {}),
      };
      try {
        localStorage.setItem(EXTRA_PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('text-size-a', 'text-size-a-plus', 'text-size-a-plus-plus');
    if (textSize === 'A') {
      root.classList.add('text-size-a');
      root.style.fontSize = '16px';
    } else if (textSize === 'A+') {
      root.classList.add('text-size-a-plus');
      root.style.fontSize = '19px';
    } else if (textSize === 'A++') {
      root.classList.add('text-size-a-plus-plus');
      root.style.fontSize = '22px';
    }
  }, [textSize]);

  const t = (key: string): string => {
    const item = DICTIONARY[key];
    if (!item) return key;
    return item[language] || item.en;
  };

  return (
    <PreferencesContext.Provider
      value={{
        textSize,
        setTextSize,
        language,
        setLanguage,
        themeMode,
        setThemeMode,
        isDarkMode,
        toggleDarkMode,
        voiceInputEnabled: extraPrefs.voiceInputEnabled,
        setVoiceInputEnabled: (v) => updateExtraPref('voiceInputEnabled', v),
        reducedMotion: extraPrefs.reducedMotion,
        setReducedMotion: (v) => updateExtraPref('reducedMotion', v),
        redZoneAlertsEnabled: extraPrefs.redZoneAlertsEnabled,
        setRedZoneAlertsEnabled: (v) => updateExtraPref('redZoneAlertsEnabled', v),
        confirmUnusualReadings: extraPrefs.confirmUnusualReadings,
        setConfirmUnusualReadings: (v) => updateExtraPref('confirmUnusualReadings', v),
        reminderMorning: extraPrefs.reminderMorning,
        setReminderMorning: (v) => updateExtraPref('reminderMorning', v),
        reminderEvening: extraPrefs.reminderEvening,
        setReminderEvening: (v) => updateExtraPref('reminderEvening', v),
        weightUnit: extraPrefs.weightUnit,
        setWeightUnit: (v) => updateExtraPref('weightUnit', v),
        sugarUnit: extraPrefs.sugarUnit,
        setSugarUnit: (v) => updateExtraPref('sugarUnit', v),
        defaultVitalTab: extraPrefs.defaultVitalTab,
        setDefaultVitalTab: (v) => updateExtraPref('defaultVitalTab', v),
        hydrateFromServer,
        t,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
};
