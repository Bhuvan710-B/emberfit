import type { LiveWorkoutConfig } from '../components/ActiveWorkoutModal';
import type { GhostKind } from '../engines/ghostEngine';
import type { SetEntry } from '../types/models';
import { safeUUID } from './database';

export const WORKOUT_DRAFT_KEY = 'emberfit.activeWorkout.v1';
export interface WorkoutDraft {
  version: 1;
  id: string;
  config: LiveWorkoutConfig;
  startedAt: number;
  restEndsAt: number;
  exerciseName: string;
  ghostKind: GhostKind;
  gymMode: boolean;
  sets: SetEntry[];
}
export function readWorkoutDraft(): WorkoutDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(WORKOUT_DRAFT_KEY) || 'null');
    if (!draft || draft.version !== 1 || typeof draft.id !== 'string' || !Number.isFinite(draft.startedAt)
      || !Number.isFinite(draft.restEndsAt) || !draft.config || typeof draft.config.exerciseName !== 'string'
      || typeof draft.exerciseName !== 'string' || !['last', 'best', 'avg3'].includes(draft.ghostKind)
      || !Array.isArray(draft.sets) || !draft.sets.every((set: SetEntry) => typeof set.id === 'string'
        && typeof set.exerciseName === 'string' && Number.isFinite(set.weightKg) && Number.isFinite(set.reps)
        && typeof set.isCompleted === 'boolean')) return null;
    return draft;
  } catch { return null; }
}
export function writeWorkoutDraft(draft: WorkoutDraft) {
  localStorage.setItem(WORKOUT_DRAFT_KEY, JSON.stringify(draft));
}
export function clearWorkoutDraft() { localStorage.removeItem(WORKOUT_DRAFT_KEY); }
export function createWorkoutDraft(config: LiveWorkoutConfig): WorkoutDraft {
  return {
    version: 1, id: safeUUID(), config, startedAt: Date.now(), restEndsAt: 0,
    exerciseName: config.exerciseName, ghostKind: 'last', gymMode: false,
    sets: Array.from({ length: config.sets }, (_, index) => ({
      id: safeUUID(), setNumber: index + 1, exerciseName: config.exerciseName,
      weightKg: config.weightKg, reps: config.reps, timestamp: new Date().toISOString(),
      isCompleted: false, isPR: false, isWarmup: false, restSeconds: 60,
    })),
  };
}
