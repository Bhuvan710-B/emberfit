import type { ExerciseCatalogItem, MuscleGroup } from '../types/models';

export const EXERCISE_CATALOG: ExerciseCatalogItem[] = [
  // Chest
  { name: 'Barbell Bench Press', primaryMuscle: 'Chest', equipment: 'Barbell', defaultWeightKg: 60, defaultReps: 8 },
  { name: 'Incline Dumbbell Press', primaryMuscle: 'Chest', equipment: 'Dumbbell', defaultWeightKg: 24, defaultReps: 10 },
  { name: 'Cable Chest Fly', primaryMuscle: 'Chest', equipment: 'Cable', defaultWeightKg: 15, defaultReps: 12 },
  { name: 'Push-Ups', primaryMuscle: 'Chest', equipment: 'Bodyweight', defaultWeightKg: 0, defaultReps: 15 },
  // Back
  { name: 'Barbell Deadlift', primaryMuscle: 'Back', equipment: 'Barbell', defaultWeightKg: 100, defaultReps: 5 },
  { name: 'Lat Pulldown', primaryMuscle: 'Back', equipment: 'Cable', defaultWeightKg: 55, defaultReps: 10 },
  { name: 'Barbell Bent-Over Row', primaryMuscle: 'Back', equipment: 'Barbell', defaultWeightKg: 60, defaultReps: 8 },
  { name: 'Pull-Ups', primaryMuscle: 'Back', equipment: 'Bodyweight', defaultWeightKg: 0, defaultReps: 8 },
  // Legs
  { name: 'Barbell Squat', primaryMuscle: 'Legs', equipment: 'Barbell', defaultWeightKg: 80, defaultReps: 6 },
  { name: 'Romanian Deadlift', primaryMuscle: 'Legs', equipment: 'Barbell', defaultWeightKg: 70, defaultReps: 8 },
  { name: 'Leg Press', primaryMuscle: 'Legs', equipment: 'Machine', defaultWeightKg: 120, defaultReps: 10 },
  { name: 'Walking Lunges', primaryMuscle: 'Legs', equipment: 'Dumbbell', defaultWeightKg: 16, defaultReps: 12 },
  // Shoulders
  { name: 'Overhead Press', primaryMuscle: 'Shoulders', equipment: 'Barbell', defaultWeightKg: 40, defaultReps: 8 },
  { name: 'Dumbbell Lateral Raise', primaryMuscle: 'Shoulders', equipment: 'Dumbbell', defaultWeightKg: 10, defaultReps: 12 },
  { name: 'Face Pulls', primaryMuscle: 'Shoulders', equipment: 'Cable', defaultWeightKg: 20, defaultReps: 15 },
  // Biceps
  { name: 'Barbell Bicep Curl', primaryMuscle: 'Biceps', equipment: 'Barbell', defaultWeightKg: 25, defaultReps: 10 },
  { name: 'Hammer Curl', primaryMuscle: 'Biceps', equipment: 'Dumbbell', defaultWeightKg: 14, defaultReps: 10 },
  // Triceps
  { name: 'Tricep Rope Pushdown', primaryMuscle: 'Triceps', equipment: 'Cable', defaultWeightKg: 25, defaultReps: 12 },
  { name: 'Dips', primaryMuscle: 'Triceps', equipment: 'Bodyweight', defaultWeightKg: 0, defaultReps: 10 },
  // Glutes
  { name: 'Barbell Hip Thrust', primaryMuscle: 'Glutes', equipment: 'Barbell', defaultWeightKg: 90, defaultReps: 8 },
  { name: 'Bulgarian Split Squat', primaryMuscle: 'Glutes', equipment: 'Dumbbell', defaultWeightKg: 18, defaultReps: 10 },
  // Core
  { name: 'Hanging Leg Raise', primaryMuscle: 'Core', equipment: 'Bodyweight', defaultWeightKg: 0, defaultReps: 12 },
  { name: 'Cable Crunch', primaryMuscle: 'Core', equipment: 'Cable', defaultWeightKg: 30, defaultReps: 15 },
];

export const WORKOUT_SPLITS = [
  { id: 'Push Day', label: 'Push Day (Chest, Shoulders, Triceps)' },
  { id: 'Pull Day', label: 'Pull Day (Back & Biceps)' },
  { id: 'Leg Day', label: 'Leg Day (Quads, Hamstrings, Glutes)' },
  { id: 'Full Body', label: 'Full Body' },
] as const;

export function inferMuscleGroup(exerciseName: string): MuscleGroup {
  const exact = EXERCISE_CATALOG.find(
    (e) => e.name.toLowerCase() === exerciseName.trim().toLowerCase()
  );
  if (exact) return exact.primaryMuscle;

  const lower = exerciseName.toLowerCase();
  if (lower.includes('bench') || lower.includes('chest') || lower.includes('fly') || lower.includes('push')) return 'Chest';
  if (lower.includes('row') || lower.includes('pull') || lower.includes('deadlift') || lower.includes('lat')) return 'Back';
  if (lower.includes('squat') || lower.includes('leg') || lower.includes('lunge') || lower.includes('calf')) return 'Legs';
  if (lower.includes('shoulder') || lower.includes('overhead') || lower.includes('lateral')) return 'Shoulders';
  if (lower.includes('curl') || lower.includes('bicep')) return 'Biceps';
  if (lower.includes('tricep') || lower.includes('dip') || lower.includes('pushdown')) return 'Triceps';
  if (lower.includes('hip') || lower.includes('glute')) return 'Glutes';
  if (lower.includes('plank') || lower.includes('ab') || lower.includes('crunch')) return 'Core';
  return 'Chest';
}

export function recommendedSplitForMuscle(muscle: MuscleGroup): string {
  switch (muscle) {
    case 'Back':
    case 'Biceps':
      return 'Pull Day';
    case 'Legs':
    case 'Glutes':
      return 'Leg Day';
    case 'Core':
      return 'Full Body';
    default:
      return 'Push Day';
  }
}
