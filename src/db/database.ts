import Dexie, { type Table } from 'dexie';
import type {
  UserProfile,
  WorkoutSession,
  WaterLog,
  FoodLog,
  SupplyItem,
  GhostRaceRecord,
} from '../types/models';

export class EmberFitDB extends Dexie {
  userProfiles!: Table<UserProfile, string>;
  workoutSessions!: Table<WorkoutSession, string>;
  waterLogs!: Table<WaterLog, string>;
  foodLogs!: Table<FoodLog, string>;
  supplyItems!: Table<SupplyItem, string>;
  ghostRaces!: Table<GhostRaceRecord, string>;

  constructor() {
    super('EmberFitPWA');
    this.version(1).stores({
      userProfiles: 'id',
      workoutSessions: 'id, date, isCompleted',
      waterLogs: 'id, timestamp',
      foodLogs: 'id, timestamp, mealType',
      supplyItems: 'id, name, category, storageLocation, addedDate',
      ghostRaces: 'id, date, exerciseName',
    });
  }
}

export function safeUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const db = new EmberFitDB();

export async function initializeDefaultsIfNeeded(): Promise<void> {
  const profiles = await db.userProfiles.toArray();
  if (profiles.length === 0) {
    await db.userProfiles.add({
      id: safeUUID(),
      name: 'Athlete',
      dailyCalorieTarget: 2400,
      dailyWaterTargetMl: 3000,
      dailyProteinTargetGrams: 160,
      dailyCarbsTargetGrams: 250,
      dailyFatTargetGrams: 70,
      weightKg: 75,
      heightCm: 178,
      age: 26,
      biologicalSex: 'male',
      isLavaAnimationTheme: true,
      liveActivitiesEnabled: true,
      reminderIntervalMinutes: 60,
      soundAndHapticsEnabled: true,
    });
  }

  const sessions = await db.workoutSessions.toArray();
  const hasBenchHistory = sessions.some(
    (s) =>
      s.isCompleted &&
      s.exercises.some(
        (ex) =>
          ex.exerciseName === 'Barbell Bench Press' &&
          ex.sets.some((set) => set.isCompleted && !set.isWarmup)
      )
  );

  if (!hasBenchHistory) {
    const twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
    await db.workoutSessions.add({
      id: safeUUID(),
      name: 'Chest & Triceps Day',
      date: twoDaysAgo,
      startedAt: twoDaysAgo,
      completedAt: twoDaysAgo,
      durationSeconds: 2700,
      isCompleted: true,
      notes: 'Historical bench baseline',
      exercises: [
        {
          id: safeUUID(),
          exerciseName: 'Barbell Bench Press',
          primaryMuscle: 'Chest',
          orderIndex: 0,
          sets: [
            {
              id: safeUUID(),
              setNumber: 1,
              exerciseName: 'Barbell Bench Press',
              weightKg: 80,
              reps: 5,
              timestamp: twoDaysAgo,
              isCompleted: true,
              isPR: false,
              isWarmup: false,
              restSeconds: 90,
            },
            {
              id: safeUUID(),
              setNumber: 2,
              exerciseName: 'Barbell Bench Press',
              weightKg: 80,
              reps: 5,
              timestamp: twoDaysAgo,
              isCompleted: true,
              isPR: false,
              isWarmup: false,
              restSeconds: 90,
            },
            {
              id: safeUUID(),
              setNumber: 3,
              exerciseName: 'Barbell Bench Press',
              weightKg: 80,
              reps: 5,
              timestamp: twoDaysAgo,
              isCompleted: true,
              isPR: false,
              isWarmup: false,
              restSeconds: 90,
            },
          ],
        },
      ],
    });
  }

  const supplies = await db.supplyItems.toArray();
  if (supplies.length === 0) {
    const now = new Date();
    const inDays = (d: number) => new Date(now.getTime() + d * 86400 * 1000).toISOString();
    await db.supplyItems.bulkAdd([
      {
        id: safeUUID(),
        name: 'Chicken Breast',
        category: 'Meat & Eggs',
        storageLocation: 'Fridge',
        currentQuantity: 1,
        totalCapacity: 1.5,
        unit: 'kg',
        dailyUsage: 0.25,
        restockThreshold: 0.3,
        targetMuscleFocus: 'All',
        notes: 'Lean protein staple',
        isAvailable: true,
        caloriesPerServing: 220,
        proteinPerServing: 46,
        carbsPerServing: 0,
        fatPerServing: 5,
        expiryDate: inDays(5),
        isTickedInShoppingList: false,
        addedDate: now.toISOString(),
      },
      {
        id: safeUUID(),
        name: 'Whole Eggs',
        category: 'Meat & Eggs',
        storageLocation: 'Fridge',
        currentQuantity: 10,
        totalCapacity: 12,
        unit: 'eggs',
        dailyUsage: 2,
        restockThreshold: 4,
        targetMuscleFocus: 'All',
        notes: '',
        isAvailable: true,
        caloriesPerServing: 145,
        proteinPerServing: 12,
        carbsPerServing: 1,
        fatPerServing: 10,
        expiryDate: inDays(10),
        isTickedInShoppingList: false,
        addedDate: now.toISOString(),
      },
      {
        id: safeUUID(),
        name: 'Whey Protein Isolate',
        category: 'Gym Supplements',
        storageLocation: 'Cupboard',
        currentQuantity: 24,
        totalCapacity: 30,
        unit: 'servings',
        dailyUsage: 1,
        restockThreshold: 5,
        targetMuscleFocus: 'All',
        notes: '',
        isAvailable: true,
        caloriesPerServing: 120,
        proteinPerServing: 25,
        carbsPerServing: 2,
        fatPerServing: 1,
        expiryDate: inDays(120),
        isTickedInShoppingList: false,
        addedDate: now.toISOString(),
      },
      {
        id: safeUUID(),
        name: 'Fresh Spinach',
        category: 'Vegetables',
        storageLocation: 'Fridge',
        currentQuantity: 50,
        totalCapacity: 250,
        unit: 'g',
        dailyUsage: 50,
        restockThreshold: 100,
        targetMuscleFocus: 'All',
        notes: '',
        isAvailable: true,
        caloriesPerServing: 23,
        proteinPerServing: 3,
        carbsPerServing: 4,
        fatPerServing: 0,
        expiryDate: inDays(2),
        isTickedInShoppingList: false,
        addedDate: now.toISOString(),
      },
    ]);
  }
}
