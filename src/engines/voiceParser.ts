import { EXERCISE_CATALOG } from './exerciseCatalog';

export type VoiceParsedResult =
  | {
      type: 'workoutSet';
      exerciseName: string;
      weightKg: number;
      reps: number;
      isRepeat: boolean;
      summary: string;
    }
  | {
      type: 'water';
      amountMl: number;
      summary: string;
    }
  | {
      type: 'meal';
      name: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      summary: string;
    }
  | {
      type: 'workoutAction';
      action: 'Start Workout' | 'End Workout' | 'Skip Rest';
      summary: string;
    }
  | {
      type: 'undo';
      summary: string;
    }
  | {
      type: 'needsClarification';
      prompt: string;
    }
  | {
      type: 'unknown';
      transcript: string;
    };

const WORD_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};

function normalizeSpokenNumbers(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .map((token) => {
      const clean = token.replace(/[^a-z0-9.]/g, '');
      return WORD_NUMBERS[clean] !== undefined ? String(WORD_NUMBERS[clean]) : token;
    })
    .join(' ');
}

export function parseVoiceCommand(rawText: string): VoiceParsedResult {
  const trimmed = rawText.trim();
  if (!trimmed) return { type: 'unknown', transcript: rawText };

  const text = normalizeSpokenNumbers(trimmed);

  // Undo
  if (/\b(undo|cancel that|revert)\b/.test(text)) {
    return { type: 'undo', summary: 'Undo last logged action' };
  }

  // Repeat last set
  if (/\b(same again|repeat|another set|one more)\b/.test(text)) {
    return {
      type: 'workoutSet',
      exerciseName: 'Barbell Bench Press',
      weightKg: 60,
      reps: 8,
      isRepeat: true,
      summary: 'Repeat your most recent working set',
    };
  }

  // Workout actions
  if (/\b(start workout|begin workout|start live)\b/.test(text)) {
    return { type: 'workoutAction', action: 'Start Workout', summary: 'Start a live workout session' };
  }
  if (/\b(end workout|finish workout|stop workout)\b/.test(text)) {
    return { type: 'workoutAction', action: 'End Workout', summary: 'Finish your active workout' };
  }
  if (/\b(skip rest|next set|end rest)\b/.test(text)) {
    return { type: 'workoutAction', action: 'Skip Rest', summary: 'Skip active rest timer' };
  }

  // Water
  if (/\b(water|drank|sip|ml|liter|litre|oz|glass)\b/.test(text) && !/\b(shake|protein)\b/.test(text)) {
    const literMatch = text.match(/(\d+(?:\.\d+)?)\s*(l|liter|litre|liters|litres)\b/);
    const mlMatch = text.match(/(\d+)\s*ml\b/);
    const ozMatch = text.match(/(\d+(?:\.\d+)?)\s*oz\b/);
    let ml = 250;
    if (literMatch) ml = Math.round(parseFloat(literMatch[1]) * 1000);
    else if (mlMatch) ml = parseInt(mlMatch[1], 10);
    else if (ozMatch) ml = Math.round(parseFloat(ozMatch[1]) * 29.57);
    else if (text.includes('glass')) ml = 250;
    else if (text.includes('bottle')) ml = 500;
    ml = Math.max(25, Math.min(5000, ml));
    return { type: 'water', amountMl: ml, summary: `Log ${ml} ml of water` };
  }

  // Meals
  if (/\b(ate|had|eat|meal|eggs?|toast|chicken|rice|oatmeal|oats|banana|shake|protein|salmon|yogurt|salad)\b/.test(text)) {
    let name = trimmed.replace(/^(i\s+)?(had|ate|eat|logged)\s+/i, '');
    name = name.charAt(0).toUpperCase() + name.slice(1);
    let calories = 350;
    let protein = 25;
    let carbs = 35;
    let fat = 12;

    if (/egg/.test(text) && /toast/.test(text)) {
      name = '2 Eggs & Toast';
      calories = 240; protein = 15; carbs = 18; fat = 11;
    } else if (/shake|whey/.test(text)) {
      name = 'Protein Shake';
      calories = 160; protein = 30; carbs = 5; fat = 2;
    } else if (/chicken/.test(text) && /rice/.test(text)) {
      name = 'Chicken & Rice Bowl';
      calories = 540; protein = 45; carbs = 62; fat = 10;
    } else if (/oat|banana/.test(text)) {
      name = 'Oatmeal with Banana';
      calories = 340; protein = 12; carbs = 58; fat = 6;
    } else if (/salmon/.test(text)) {
      name = 'Salmon & Rice';
      calories = 580; protein = 42; carbs = 50; fat = 22;
    }

    return {
      type: 'meal',
      name,
      calories,
      protein,
      carbs,
      fat,
      summary: `${name} (${calories} kcal, ${protein}g P)`,
    };
  }

  // Workout set parsing
  const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(kg|kilos?|kilograms?|lbs?|pounds?)\b/);
  const repsMatch = text.match(/(\d+)\s*(reps?|times?)\b/) || text.match(/(?:for|x)\s*(\d+)\b/);

  let matchedExercise = EXERCISE_CATALOG.find((ex) => {
    const tokens = ex.name.toLowerCase().split(' ');
    return tokens.some((t) => t.length > 3 && text.includes(t));
  })?.name;

  if (!matchedExercise) {
    if (text.includes('bench')) matchedExercise = 'Barbell Bench Press';
    else if (text.includes('squat')) matchedExercise = 'Barbell Squat';
    else if (text.includes('deadlift')) matchedExercise = 'Barbell Deadlift';
    else if (text.includes('incline')) matchedExercise = 'Incline Dumbbell Press';
    else if (text.includes('curl')) matchedExercise = 'Barbell Bicep Curl';
    else if (text.includes('row')) matchedExercise = 'Barbell Bent-Over Row';
    else if (text.includes('press')) matchedExercise = 'Overhead Press';
  }

  if (matchedExercise || weightMatch || repsMatch) {
    const nums = text.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    let weightKg = weightMatch
      ? parseFloat(weightMatch[1]) * (/lb|pound/.test(weightMatch[2]) ? 0.4536 : 1)
      : nums[0] ?? 60;
    weightKg = Math.round(Math.max(0, Math.min(1000, weightKg)) * 2) / 2;

    let reps = repsMatch
      ? parseInt(repsMatch[1], 10)
      : nums.length >= 2
      ? Math.round(nums[1])
      : 8;
    reps = Math.max(1, Math.min(500, reps));

    if (!matchedExercise) {
      return {
        type: 'needsClarification',
        prompt: 'Which exercise did you perform? Try saying "Bench press 60 kg 8 reps".',
      };
    }

    return {
      type: 'workoutSet',
      exerciseName: matchedExercise,
      weightKg,
      reps,
      isRepeat: false,
      summary: `${matchedExercise}, ${weightKg} kg × ${reps} reps`,
    };
  }

  return { type: 'unknown', transcript: trimmed };
}
