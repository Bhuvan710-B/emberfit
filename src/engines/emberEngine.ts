import type { EmberMood, EmberStage, PersonalityTone, WorkoutSession } from '../types/models';

export function startOfDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateStreakInfo(
  sessions: WorkoutSession[],
  effectiveToday: Date
): { streak: number; isGraceActive: boolean } {
  const completedDays = new Set(
    sessions.filter((s) => s.isCompleted).map((s) => startOfDayKey(new Date(s.date)))
  );
  if (completedDays.size === 0) return { streak: 0, isGraceActive: false };

  let check = new Date(effectiveToday);
  if (!completedDays.has(startOfDayKey(check))) {
    check.setDate(check.getDate() - 1);
  }

  let streak = 0;
  let graceUsed = false;
  let consecutiveMisses = 0;

  for (let i = 0; i < 365; i++) {
    const key = startOfDayKey(check);
    if (completedDays.has(key)) {
      streak += 1;
      consecutiveMisses = 0;
    } else {
      consecutiveMisses += 1;
      if (consecutiveMisses === 1 && !graceUsed) {
        graceUsed = true;
        streak += 1;
      } else {
        break;
      }
    }
    check.setDate(check.getDate() - 1);
  }

  return { streak: Math.max(1, streak), isGraceActive: graceUsed };
}

export function getEmberStage(streakDays: number): EmberStage {
  const d = Math.max(1, streakDays);
  if (d <= 3) return 'Spark';
  if (d <= 10) return 'Ember';
  if (d <= 25) return 'Flame';
  if (d <= 45) return 'Blaze';
  if (d <= 70) return 'Inferno';
  return 'Starfire';
}

export function getEmberStageInfo(stage: EmberStage): { range: string; description: string; nextDays: number } {
  switch (stage) {
    case 'Spark':
      return { range: 'Days 1–3', description: 'A tiny floating light born from your very first movement.', nextDays: 4 };
    case 'Ember':
      return { range: 'Days 4–10', description: 'A small glowing coal with a rising flame tip and curious eyes.', nextDays: 11 };
    case 'Flame':
      return { range: 'Days 11–25', description: 'A confident flame spirit swaying with athletic rhythm.', nextDays: 26 };
    case 'Blaze':
      return { range: 'Days 26–45', description: 'A tall, double-layered blazing aura with orbiting solar sparks.', nextDays: 46 };
    case 'Inferno':
      return { range: 'Days 46–70', description: 'A swirling vortex of raw kinetic heat and power.', nextDays: 71 };
    case 'Starfire':
      return { range: 'Days 71–100+', description: 'A celestial white-gold entity crowned with a luminous halo.', nextDays: 100 };
  }
}

export function getEmberMood(params: {
  todaySets: number;
  todayWaterMl: number;
  waterTargetMl: number;
  hour: number;
}): EmberMood {
  if (params.hour >= 21 || params.hour < 6) return 'Sleepy';
  if (params.todaySets >= 12) return 'Hyped';
  if (params.todaySets > 0) return 'Energized';
  const ratio = params.todayWaterMl / Math.max(1, params.waterTargetMl);
  if (ratio >= 0.8) return 'Hydrated';
  if (params.hour >= 12 && ratio < 0.35) return 'Thirsty';
  return 'Energized';
}

export function getToneGreeting(tone: PersonalityTone, mood: EmberMood, name: string): string {
  const who = name && name !== 'Athlete' ? name : 'champ';
  if (mood === 'Sleepy') return `Resting peacefully with you, ${who}. Muscles and spirit recover tonight.`;
  if (mood === 'Thirsty') {
    switch (tone) {
      case 'Fiery': return `Spark's running dry, ${who}! Grab 250 ml to fire up!`;
      case 'Stoic': return `Hydration is below pace. Take a steady sip, ${who}.`;
      case 'Playful': return `Glug glug time, ${who}! Ember wants a splash!`;
      default: return `You've got this, ${who}—a quick glass of water will brighten your energy.`;
    }
  }
  switch (tone) {
    case 'Fiery': return `Bringing serious heat today, ${who}! Let's chase a PR!`;
    case 'Stoic': return `Steady focus and clean reps today, ${who}.`;
    case 'Playful': return `Bouncing with sparks today, ${who}! Ready to move?`;
    default: return `Glowing strong today, ${who}! Every small win counts.`;
  }
}
