import type { SleepLog } from '../types/models';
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
  sleepLogs!: Table<SleepLog, string>;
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
    this.version(2).stores({ sleepLogs: 'id, &wakeDate, start, end' });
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

}
