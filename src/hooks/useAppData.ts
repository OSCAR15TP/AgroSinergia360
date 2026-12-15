import { useState, useEffect, useCallback, useRef } from 'react';
import type { AppData, FarmConfig } from '@/types';
import { loadCloudData, syncAllData } from '@/lib/cloudSync';

const LEGACY_STORAGE_KEY = 'agro360_data_v1';
const LEGACY_CLAIM_KEY = 'agro360_legacy_claimed';

function storageKeyFor(userId: string): string {
  return `${LEGACY_STORAGE_KEY}:${userId}`;
}

export const defaultFarmConfig: FarmConfig = {
  farmName: 'Mi Finca',
  location: '',
  size: 0,
  modules: { coffee: true, rice: true, cacao: true },
  lastBackup: null,
};

export const defaultData: AppData = {
  farmConfig: defaultFarmConfig,
  coffeeDiagnoses: [],
  coffeeHarvests: [],
  ricePlots: [],
  riceHarvests: [],
  cacaoLots: [],
  cacaoHarvests: [],
  cacaoDiagnoses: [],
  cacaoManagement: [],
  events: [],
  economicRecords: [],
  carbonRecords: [],
};

function mergeAppData(value: unknown): AppData {
  if (!value || typeof value !== 'object') return defaultData;

  const parsed = value as Partial<AppData> & { farmConfig?: Partial<FarmConfig> };
  return {
    ...defaultData,
    ...parsed,
    farmConfig: {
      ...defaultFarmConfig,
      ...parsed.farmConfig,
      modules: {
        ...defaultFarmConfig.modules,
        ...(parsed.farmConfig?.modules ?? {}),
      },
    },
    coffeeDiagnoses: Array.isArray(parsed.coffeeDiagnoses) ? parsed.coffeeDiagnoses : [],
    coffeeHarvests: Array.isArray(parsed.coffeeHarvests) ? parsed.coffeeHarvests : [],
    ricePlots: Array.isArray(parsed.ricePlots) ? parsed.ricePlots : [],
    riceHarvests: Array.isArray(parsed.riceHarvests) ? parsed.riceHarvests : [],
    cacaoLots: Array.isArray(parsed.cacaoLots) ? parsed.cacaoLots : [],
    cacaoHarvests: Array.isArray(parsed.cacaoHarvests) ? parsed.cacaoHarvests : [],
    cacaoDiagnoses: Array.isArray(parsed.cacaoDiagnoses) ? parsed.cacaoDiagnoses : [],
    cacaoManagement: Array.isArray(parsed.cacaoManagement) ? parsed.cacaoManagement : [],
    events: Array.isArray(parsed.events) ? parsed.events : [],
    economicRecords: Array.isArray(parsed.economicRecords) ? parsed.economicRecords : [],
    carbonRecords: Array.isArray(parsed.carbonRecords) ? parsed.carbonRecords : [],
  };
}

function loadLocal(userId: string): AppData {
  try {
    let stored = localStorage.getItem(storageKeyFor(userId));
    if (!stored && !localStorage.getItem(LEGACY_CLAIM_KEY)) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        stored = legacy;
        localStorage.setItem(LEGACY_CLAIM_KEY, userId);
      }
    }
    if (stored) return mergeAppData(JSON.parse(stored));
  } catch {
    // ignore corrupted storage
  }
  return defaultData;
}

export function useAppData(userId: string, authReady = true) {
  const [data, setData] = useState<AppData>(() => loadLocal(userId));
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const loadedCloud = useRef(false);
  const lastSyncedRef = useRef<AppData | undefined>(undefined);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (!authReady || !userId || loadedCloud.current) return;
    loadedCloud.current = true;
    loadCloudData(userId)
      .then((cloud) => {
        if (!cloud) return;
        setData((current) => {
          const cloudCount =
            cloud.coffeeDiagnoses.length +
            cloud.coffeeHarvests.length +
            cloud.ricePlots.length +
            cloud.riceHarvests.length +
            cloud.cacaoLots.length +
            cloud.cacaoHarvests.length +
            cloud.cacaoDiagnoses.length +
            cloud.cacaoManagement.length +
            cloud.events.length +
            cloud.economicRecords.length +
            cloud.carbonRecords.length;
          const cloudHasData = cloudCount > 0 || cloud.farmConfig.farmName !== 'Mi Finca';
          if (!cloudHasData) {
            lastSyncedRef.current = undefined;
            return current;
          }
          const merged = {
            ...current,
            ...cloud,
            farmConfig: { ...current.farmConfig, ...cloud.farmConfig },
          };
          lastSyncedRef.current = merged;
          return merged;
        });
        setCloudReady(true);
        setCloudSynced(true);
      })
      .catch((err) => {
        console.error('Failed to load Firestore farm data:', err);
      });
  }, [authReady, userId]);

  useEffect(() => {
    if (!authReady || !userId || !cloudReady || !isOnline) return;
    const prev = lastSyncedRef.current;
    if (prev && JSON.stringify(prev) === JSON.stringify(data)) {
      setCloudSynced(true);
      return;
    }

    const timer = setTimeout(() => {
      const snapshot = data;
      syncAllData(userId, snapshot, prev)
        .then(() => {
          lastSyncedRef.current = snapshot;
          setCloudSynced(true);
        })
        .catch((err) => {
          console.error('Firestore sync error:', err);
          setCloudSynced(false);
        });
    }, 1500);
    return () => clearTimeout(timer);
  }, [authReady, userId, data, cloudReady, isOnline]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyFor(userId), JSON.stringify(data));
    } catch {
      // storage full or unavailable
    }
  }, [data, userId]);

  const update = useCallback((updater: (prev: AppData) => AppData) => {
    setData(updater);
  }, []);

  const resetData = useCallback(() => {
    setData(defaultData);
  }, []);

  const exportData = useCallback((): string => {
    return JSON.stringify(data, null, 2);
  }, [data]);

  const importData = useCallback((json: string): boolean => {
    try {
      setData(mergeAppData(JSON.parse(json)));
      return true;
    } catch {
      return false;
    }
  }, []);

  return { data, update, isOnline, resetData, exportData, importData, cloudSynced };
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function daysUntil(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 0;
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}
