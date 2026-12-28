import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AnalysisRecord, AppSettings, PendingMedia } from '../types';
import {
  clearStoredHistory,
  DEFAULT_SETTINGS,
  loadHistory,
  loadSettings,
  MAX_HISTORY_ITEMS,
  saveHistory,
  saveSettings,
} from '../lib/storage';

interface AppContextValue {
  records: AnalysisRecord[];
  addRecord: (record: AnalysisRecord) => void;
  removeRecord: (id: string) => void;
  clearHistory: () => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  pendingMedia: PendingMedia | null;
  setPendingMedia: (media: PendingMedia | null) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState<AnalysisRecord[]>(() => loadHistory());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [pendingMedia, setPendingMediaState] = useState<PendingMedia | null>(null);

  useEffect(() => {
    saveHistory(records);
  }, [records]);

  useEffect(() => {
    saveSettings(settings);
    document.documentElement.dataset.motion = settings.motionEffects ? 'full' : 'reduced';
  }, [settings]);

  const addRecord = useCallback((record: AnalysisRecord) => {
    setRecords((current) =>
      [record, ...current.filter((item) => item.id !== record.id)].slice(0, MAX_HISTORY_ITEMS),
    );
  }, []);

  const removeRecord = useCallback((id: string) => {
    setRecords((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setRecords([]);
    clearStoredHistory();
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const setPendingMedia = useCallback((media: PendingMedia | null) => {
    setPendingMediaState(media);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      records,
      addRecord,
      removeRecord,
      clearHistory,
      settings,
      updateSettings,
      resetSettings,
      pendingMedia,
      setPendingMedia,
    }),
    [
      records,
      addRecord,
      removeRecord,
      clearHistory,
      settings,
      updateSettings,
      resetSettings,
      pendingMedia,
      setPendingMedia,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside <AppProvider>.');
  return context;
}
