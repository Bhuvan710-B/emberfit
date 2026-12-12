export type SectionKey = 'today' | 'workouts' | 'hydration' | 'nutrition';

export const SECTION_COLORS: Record<SectionKey | 'muscles', string> = {
  today: '#8F47FF',
  workouts: '#FF1494',
  muscles: '#FF611F',
  hydration: '#00E0FF',
  nutrition: '#73F233',
};

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Glutes'
  | 'Core';

export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  Chest: '#FF1494',
  Back: '#00E0FF',
  Legs: '#73F233',
  Shoulders: '#FF611F',
  Biceps: '#8F47FF',
  Triceps: '#F43F5E',
  Glutes: '#F59E0B',
  Core: '#14B8A6',
};

export type PersonalityTone = 'Encouraging' | 'Fiery' | 'Stoic' | 'Playful';

export const PERSONALITY_TONES: { tone: PersonalityTone; subtitle: string }[] = [
  { tone: 'Encouraging', subtitle: 'Supportive, positive, and gentle guidance' },
  { tone: 'Fiery', subtitle: 'High-energy sparks and gym excitement' },
  { tone: 'Stoic', subtitle: 'Calm, steady, and focused on discipline' },
  { tone: 'Playful', subtitle: 'Bubbly spirit with cheeky enthusiasm' },
];

export type EmberStage = 'Spark' | 'Ember' | 'Flame' | 'Blaze' | 'Inferno' | 'Starfire';
export type EmberMood = 'Energized' | 'Hydrated' | 'Thirsty' | 'Hungry' | 'Sleepy' | 'Hyped';

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';

export type StorageLocation = 'Fridge' | 'Freezer' | 'Cupboard';

export type SupplyCategory =
  | 'Meat & Eggs'
  | 'Dairy'
  | 'Vegetables'
  | 'Fruit'
  | 'Grains & Flour'
  | 'Oils & Spices'
  | 'Snacks'
  | 'Drinks'
  | 'Gym Supplements'
  | 'Gym Gear'
  | 'Hydration Aid'
  | 'Recovery & Mobility';

export interface UserProfile {
  id: string;
  name: string;
  dailyCalorieTarget: number;
  dailyWaterTargetMl: number;
  dailyProteinTargetGrams: number;
  dailyCarbsTargetGrams: number;
  dailyFatTargetGrams: number;
  weightKg: number;
  heightCm: number;
  age: number;
  biologicalSex: 'male' | 'female';
  isLavaAnimationTheme: boolean;
  liveActivitiesEnabled: boolean;
  reminderIntervalMinutes: number;
  soundAndHapticsEnabled: boolean;
}

export interface SetEntry {
  id: string;
  setNumber: number;
  exerciseName: string;
  weightKg: number;
  reps: number;
  timestamp: string;
  isCompleted: boolean;
  isPR: boolean;
  isWarmup: boolean;
  restSeconds: number;
  rpe?: number;
}

export interface ExerciseLog {
  id: string;
  exerciseName: string;
  primaryMuscle: MuscleGroup;
  orderIndex: number;
  sets: SetEntry[];
}

export interface WorkoutSession {
  id: string;
  date: string;
  name: string;
  durationSeconds: number;
  isCompleted: boolean;
  notes: string;
  startedAt: string;
  completedAt?: string;
  exercises: ExerciseLog[];
}

export interface WaterLog {
  id: string;
  timestamp: string;
  amountMl: number;
}

export interface FoodLog {
  id: string;
  timestamp: string;
  name: string;
  mealType: MealType;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export interface SupplyItem {
  id: string;
  name: string;
  category: SupplyCategory;
  currentQuantity: number;
  totalCapacity: number;
  unit: string;
  dailyUsage: number;
  restockThreshold: number;
  lastUsedDate?: string;
  targetMuscleFocus: string;
  notes: string;
  isAvailable: boolean;
  caloriesPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
  storageLocation: StorageLocation;
  expiryDate?: string;
  isTickedInShoppingList: boolean;
  addedDate: string;
}

export interface GhostRaceRecord {
  id: string;
  date: string;
  exerciseName: string;
  didBeatGhost: boolean;
  volumeDeltaKg: number;
  beatenSetsCount: number;
  totalSetsCount: number;
}

export interface ExerciseCatalogItem {
  name: string;
  primaryMuscle: MuscleGroup;
  equipment: 'Barbell' | 'Dumbbell' | 'Machine' | 'Bodyweight' | 'Cable';
  defaultWeightKg: number;
  defaultReps: number;
}

export type SleepLog = { id: string; start: number; end: number; wakeDate: string };
