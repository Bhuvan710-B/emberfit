import type { ExerciseCatalogItem, MuscleGroup, WorkoutSession } from '../types/models';
import { EXERCISE_CATALOG } from './exerciseCatalog';

export interface MuscleRecoveryStatus {
  muscle: MuscleGroup;
  recoveryPercentage: number; // 0..1
  recentSets72h: number;
  lastTrainedDate?: string;
  recommendedExercises: ExerciseCatalogItem[];
}

const ALL_MUSCLES: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Glutes',
  'Core',
];

export function evaluateMuscleRecovery(
  sessions: WorkoutSession[],
  now: Date = new Date()
): MuscleRecoveryStatus[] {
  const cutoff72h = now.getTime() - 72 * 3600 * 1000;

  return ALL_MUSCLES.map((muscle) => {
    let recentSets = 0;
    let lastTrainedMs = 0;

    for (const s of sessions) {
      if (!s.isCompleted) continue;
      const ms = new Date(s.date).getTime();
      for (const ex of s.exercises) {
        if (ex.primaryMuscle === muscle) {
          const completed = ex.sets.filter((st) => st.isCompleted && !st.isWarmup).length;
          if (completed > 0) {
            if (ms > lastTrainedMs) lastTrainedMs = ms;
            if (ms >= cutoff72h) {
              const hoursAgo = Math.max(0, (now.getTime() - ms) / 3600000);
              const decay = Math.max(0.15, 1 - hoursAgo / 72);
              recentSets += Math.round(completed * decay);
            }
          }
        }
      }
    }

    const fatigue = Math.min(0.99, recentSets / 14);
    const recoveryPercentage = Math.max(0.01, Math.min(1, 1 - fatigue));

    return {
      muscle,
      recoveryPercentage,
      recentSets72h: recentSets,
      lastTrainedDate: lastTrainedMs > 0 ? new Date(lastTrainedMs).toISOString() : undefined,
      recommendedExercises: EXERCISE_CATALOG.filter((e) => e.primaryMuscle === muscle),
    };
  });
}

export function topRecommendedMuscles(sessions: WorkoutSession[], now: Date = new Date()): MuscleRecoveryStatus[] {
  return [...evaluateMuscleRecovery(sessions, now)].sort(
    (a, b) => b.recoveryPercentage - a.recoveryPercentage
  );
}
