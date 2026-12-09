import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db, initializeDefaultsIfNeeded, safeUUID } from '../db/database';
import type {
  FoodLog,
  GhostRaceRecord,
  PersonalityTone,
  SupplyItem,
  UserProfile,
  WaterLog,
  WorkoutSession,
} from '../types/models';
import { startOfDayKey } from '../engines/emberEngine';

export interface UndoBanner {
  id: string;
  message: string;
  undo: () => Promise<void>;
}

export interface LiveIslandState {
  mode: 'none' | 'workout' | 'hydration';
  exerciseName?: string;
  currentSet?: number;
  totalSets?: number;
  weightKg?: number;
  reps?: number;
  isResting?: boolean;
  restEndTimeMs?: number;
  hydrationMessage?: string;
}

interface AppStateContextValue {
  ready: boolean;
  profile: UserProfile | null;
  sessions: WorkoutSession[];
  waterLogs: WaterLog[];
  foodLogs: FoodLog[];
  supplies: SupplyItem[];
  ghostRaces: GhostRaceRecord[];
  hasOnboarded: boolean;
  setHasOnboarded: (v: boolean) => void;
  personalityTone: PersonalityTone;
  setPersonalityTone: (t: PersonalityTone) => void;
  weightUnit: 'kg' | 'lbs';
  setWeightUnit: (u: 'kg' | 'lbs') => void;
  waterUnit: 'ml' | 'oz';
  setWaterUnit: (u: 'ml' | 'oz') => void;
  todaySteps: number;
  stepGoal: number;
  simulatedDayOffset: number;
  setSimulatedDayOffset: (d: number) => void;
  effectiveDate: Date;
  effectiveDayKey: string;
  todayWaterMl: number;
  todayCalories: number;
  todaySets: number;
  reloadAll: () => Promise<void>;
  logWater: (amountMl: number) => Promise<void>;
  deleteWaterLog: (log: WaterLog) => Promise<void>;
  bannerError: string | null;
  bannerSuccess: string | null;
  undoBanner: UndoBanner | null;
  showError: (msg: string) => void;
  showSuccess: (msg: string) => void;
  showUndo: (msg: string, undo: () => Promise<void>) => void;
  triggerUndo: () => Promise<void>;
  dismissError: () => void;
  liveIsland: LiveIslandState;
  setLiveIsland: React.Dispatch<React.SetStateAction<LiveIslandState>>;
  formatWeight: (kg: number) => string;
  formatWater: (ml: number) => string;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [supplies, setSupplies] = useState<SupplyItem[]>([]);
  const [ghostRaces, setGhostRaces] = useState<GhostRaceRecord[]>([]);

  const [hasOnboarded, setHasOnboardedState] = useState<boolean>(() => {
    const stored = localStorage.getItem('hasOnboarded');
    return stored === null ? true : stored === 'true';
  });
  const [personalityTone, setPersonalityToneState] = useState<PersonalityTone>(
    () => (localStorage.getItem('emberPersonalityTone') as PersonalityTone) || 'Encouraging'
  );
  const [weightUnit, setWeightUnitState] = useState<'kg' | 'lbs'>(
    () => (localStorage.getItem('weightUnit') as 'kg' | 'lbs') || 'kg'
  );
  const [waterUnit, setWaterUnitState] = useState<'ml' | 'oz'>(
    () => (localStorage.getItem('waterUnit') as 'ml' | 'oz') || 'ml'
  );
  const [simulatedDayOffset, setSimulatedDayOffsetState] = useState<number>(
    () => parseInt(localStorage.getItem('simulatedDayOffset') || '0', 10)
  );
  const [todaySteps] = useState<number>(4250);
  const [stepGoal] = useState<number>(10000);

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [undoBanner, setUndoBanner] = useState<UndoBanner | null>(null);
  const [liveIsland, setLiveIsland] = useState<LiveIslandState>({ mode: 'none' });

  const reloadAll = useCallback(async () => {
    const [p, s, w, f, sp, gr] = await Promise.all([
      db.userProfiles.toArray(),
      db.workoutSessions.toArray(),
      db.waterLogs.toArray(),
      db.foodLogs.toArray(),
      db.supplyItems.toArray(),
      db.ghostRaces.toArray(),
    ]);
    setProfile(p[0] ?? null);
    setSessions(s.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    setWaterLogs(w.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    setFoodLogs(f.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    setSupplies(sp.sort((a, b) => a.name.localeCompare(b.name)));
    setGhostRaces(gr.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await initializeDefaultsIfNeeded();
        await reloadAll();
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setReady(true);
      }
    })();
  }, [reloadAll]);

  const setHasOnboarded = (v: boolean) => {
    localStorage.setItem('hasOnboarded', String(v));
    setHasOnboardedState(v);
  };
  const setPersonalityTone = (t: PersonalityTone) => {
    localStorage.setItem('emberPersonalityTone', t);
    setPersonalityToneState(t);
  };
  const setWeightUnit = (u: 'kg' | 'lbs') => {
    localStorage.setItem('weightUnit', u);
    setWeightUnitState(u);
  };
  const setWaterUnit = (u: 'ml' | 'oz') => {
    localStorage.setItem('waterUnit', u);
    setWaterUnitState(u);
  };
  const setSimulatedDayOffset = (d: number) => {
    localStorage.setItem('simulatedDayOffset', String(d));
    setSimulatedDayOffsetState(d);
    if (d !== 0) {
      setLiveIsland((prev) => (prev.mode === 'hydration' ? { mode: 'none' } : prev));
    }
  };

  const effectiveDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + simulatedDayOffset);
    return d;
  }, [simulatedDayOffset]);

  const effectiveDayKey = useMemo(() => startOfDayKey(effectiveDate), [effectiveDate]);

  const todayWaterMl = useMemo(
    () =>
      waterLogs
        .filter((w) => startOfDayKey(new Date(w.timestamp)) === effectiveDayKey)
        .reduce((sum, w) => sum + w.amountMl, 0),
    [waterLogs, effectiveDayKey]
  );

  const todayCalories = useMemo(
    () =>
      foodLogs
        .filter((f) => startOfDayKey(new Date(f.timestamp)) === effectiveDayKey)
        .reduce((sum, f) => sum + f.calories, 0),
    [foodLogs, effectiveDayKey]
  );

  const todaySets = useMemo(
    () =>
      sessions
        .filter((s) => s.isCompleted && startOfDayKey(new Date(s.date)) === effectiveDayKey)
        .reduce(
          (sum, s) =>
            sum + s.exercises.reduce((eSum, ex) => eSum + ex.sets.filter((st) => st.isCompleted).length, 0),
          0
        ),
    [sessions, effectiveDayKey]
  );

  const showError = useCallback((msg: string) => {
    setBannerError(msg);
    setTimeout(() => setBannerError((cur) => (cur === msg ? null : cur)), 5000);
  }, []);

  const showSuccess = useCallback((msg: string) => {
    setBannerSuccess(msg);
    setTimeout(() => setBannerSuccess((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const showUndo = useCallback((msg: string, undo: () => Promise<void>) => {
    const id = safeUUID();
    setUndoBanner({ id, message: msg, undo });
    setTimeout(() => setUndoBanner((cur) => (cur?.id === id ? null : cur)), 7000);
  }, []);

  const triggerUndo = useCallback(async () => {
    if (!undoBanner) return;
    await undoBanner.undo();
    setUndoBanner(null);
    await reloadAll();
    showSuccess('Action undone');
  }, [undoBanner, reloadAll, showSuccess]);

  const logWater = useCallback(
    async (amountMl: number) => {
      const clamped = Math.max(25, Math.min(5000, Math.round(amountMl)));
      const entry: WaterLog = {
        id: safeUUID(),
        amountMl: clamped,
        timestamp: effectiveDate.toISOString(),
      };
      await db.waterLogs.add(entry);
      await reloadAll();

      const target = profile?.dailyWaterTargetMl ?? 3000;
      if (todayWaterMl + clamped >= target) {
        setLiveIsland((prev) => (prev.mode === 'hydration' ? { mode: 'none' } : prev));
      }
      showUndo(`Logged ${clamped} ml water`, async () => {
        await db.waterLogs.delete(entry.id);
      });
    },
    [effectiveDate, profile?.dailyWaterTargetMl, reloadAll, showUndo, todayWaterMl]
  );

  const deleteWaterLog = useCallback(
    async (log: WaterLog) => {
      await db.waterLogs.delete(log.id);
      await reloadAll();
      showUndo(`Removed ${log.amountMl} ml`, async () => {
        await db.waterLogs.add(log);
      });
    },
    [reloadAll, showUndo]
  );

  const formatWeight = useCallback(
    (kg: number) => {
      if (weightUnit === 'lbs') {
        return `${Math.round(kg * 2.20462)} lbs`;
      }
      return `${Number.isInteger(kg) ? kg : kg.toFixed(1)} kg`;
    },
    [weightUnit]
  );

  const formatWater = useCallback(
    (ml: number) => {
      if (waterUnit === 'oz') {
        return `${Math.round(ml / 29.5735)} oz`;
      }
      return `${ml} ml`;
    },
    [waterUnit]
  );

  return (
    <AppStateContext.Provider
      value={{
        ready,
        profile,
        sessions,
        waterLogs,
        foodLogs,
        supplies,
        ghostRaces,
        hasOnboarded,
        setHasOnboarded,
        personalityTone,
        setPersonalityTone,
        weightUnit,
        setWeightUnit,
        waterUnit,
        setWaterUnit,
        todaySteps,
        stepGoal,
        simulatedDayOffset,
        setSimulatedDayOffset,
        effectiveDate,
        effectiveDayKey,
        todayWaterMl,
        todayCalories,
        todaySets,
        reloadAll,
        logWater,
        deleteWaterLog,
        bannerError,
        bannerSuccess,
        undoBanner,
        showError,
        showSuccess,
        showUndo,
        triggerUndo,
        dismissError: () => setBannerError(null),
        liveIsland,
        setLiveIsland,
        formatWeight,
        formatWater,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
