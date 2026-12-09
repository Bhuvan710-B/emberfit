import React, { useState } from 'react';
import { CheckCircle2, Circle, Zap } from 'lucide-react';
import { EXERCISE_CATALOG } from '../engines/exerciseCatalog';
import { MUSCLE_COLORS, type MuscleGroup } from '../types/models';
import { IosSheet } from './MotionPrimitives';

const MUSCLE_TABS: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Glutes', 'Core'];

interface Props {
  initialExercise?: string;
  onBegin: (params: { exerciseName: string; muscle: MuscleGroup; weightKg: number; reps: number; sets: number }) => void;
  onClose: () => void;
}

export const StartLiveWorkoutModal: React.FC<Props> = ({ initialExercise, onBegin, onClose }) => {
  const initialCat = EXERCISE_CATALOG.find((e) => e.name === initialExercise);
  const [muscle, setMuscle] = useState<MuscleGroup>(initialCat?.primaryMuscle ?? 'Chest');
  const [selectedName, setSelectedName] = useState<string>(initialCat?.name ?? 'Barbell Bench Press');
  const [customName, setCustomName] = useState('');
  const [weightKg, setWeightKg] = useState(initialCat?.defaultWeightKg ?? 60);
  const [reps, setReps] = useState(initialCat?.defaultReps ?? 10);
  const [sets, setSets] = useState(3);

  const movements = EXERCISE_CATALOG.filter((e) => e.primaryMuscle === muscle);

  const selectMuscle = (m: MuscleGroup) => {
    setMuscle(m);
    const first = EXERCISE_CATALOG.find((e) => e.primaryMuscle === m);
    if (first) {
      setSelectedName(first.name);
      setWeightKg(first.defaultWeightKg);
      setReps(first.defaultReps);
    }
  };

  const handleBegin = () => {
    const finalName = customName.trim() || selectedName;
    onBegin({ exerciseName: finalName, muscle, weightKg, reps, sets });
  };

  return (
    <IosSheet onClose={onClose}>
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-3 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-white/10 border border-white/10 text-sm font-semibold text-white"
          >
            Cancel
          </button>
          <h2 className="text-base font-black">Live Workout Starter</h2>
          <span className="w-16" />
        </div>

        <div className="text-center space-y-1">
          <h3 className="text-lg font-black">What exercise are you starting with?</h3>
          <p className="text-xs text-white/55 max-w-[270px] mx-auto">
            The workout timer and tracker begin once you add your first exercise.
          </p>
        </div>

        {/* Target Muscle Group */}
        <div className="space-y-2">
          <div className="text-[10px] font-black tracking-[0.16em] text-pink-500 uppercase">Target Muscle Group</div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {MUSCLE_TABS.map((m) => {
              const active = muscle === m;
              return (
                <button
                  key={m}
                  onClick={() => selectMuscle(m)}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition ${
                    active ? 'bg-pink-500 text-white shadow-md shadow-pink-500/35' : 'bg-white/8 text-white/75'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        {/* Select Movement */}
        <div className="space-y-2">
          <div className="text-[10px] font-black tracking-[0.16em] text-white/55 uppercase">Select Movement</div>
          <div className="space-y-2">
            {movements.map((ex) => {
              const active = !customName.trim() && selectedName === ex.name;
              return (
                <button
                  key={ex.name}
                  onClick={() => {
                    setCustomName('');
                    setSelectedName(ex.name);
                    setWeightKg(ex.defaultWeightKg);
                    setReps(ex.defaultReps);
                  }}
                  className={`w-full px-4 py-3.5 rounded-2xl border flex items-center justify-between transition ${
                    active
                      ? 'bg-pink-500/12 border-pink-500/70 shadow-[0_0_20px_rgba(255,20,148,0.18)]'
                      : 'bg-white/[0.04] border-white/8'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {active ? (
                      <CheckCircle2 className="w-5 h-5 text-pink-500 fill-pink-500/20" />
                    ) : (
                      <Circle className="w-5 h-5 text-white/25" />
                    )}
                    <span className="text-sm font-bold text-white">{ex.name}</span>
                  </div>
                  <span className="text-xs font-semibold text-white/55">~ {ex.defaultWeightKg} kg</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Movement */}
        <div className="space-y-2">
          <div className="text-[10px] font-black tracking-[0.16em] text-white/55 uppercase">Or Enter Custom Movement</div>
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="e.g. Bulgarian Split Squats"
            className="w-full px-4 py-3.5 rounded-2xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-pink-500/60"
          />
        </div>

        {/* Starting Parameters */}
        <div
          className="rounded-3xl p-4 border border-pink-500/25 space-y-3"
          style={{ background: 'linear-gradient(145deg, rgba(28,28,34,0.85), rgba(14,14,18,0.95))' }}
        >
          <div className="text-[10px] font-black tracking-[0.16em] text-pink-500 uppercase">Starting Parameters</div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-white/[0.04] p-3 text-center space-y-2">
              <div className="text-[9px] font-black tracking-widest text-white/45 uppercase">Weight</div>
              <div className="text-xl font-black tabular-nums">
                {weightKg} <span className="text-xs font-semibold text-white/60">kg</span>
              </div>
              <div className="flex justify-center gap-1.5">
                <button
                  onClick={() => setWeightKg((w) => Math.max(0, w - 5))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-sky-400"
                >
                  -5
                </button>
                <button
                  onClick={() => setWeightKg((w) => Math.min(1000, w + 5))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-sky-400"
                >
                  +5
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.04] p-3 text-center space-y-2">
              <div className="text-[9px] font-black tracking-widest text-white/45 uppercase">Reps</div>
              <div className="text-xl font-black tabular-nums">{reps}</div>
              <div className="flex justify-center gap-1.5">
                <button
                  onClick={() => setReps((r) => Math.max(1, r - 1))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-sky-400"
                >
                  -1
                </button>
                <button
                  onClick={() => setReps((r) => Math.min(500, r + 1))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-sky-400"
                >
                  +1
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.04] p-3 text-center space-y-2">
              <div className="text-[9px] font-black tracking-widest text-white/45 uppercase">Sets</div>
              <div className="text-xl font-black tabular-nums">{sets}</div>
              <div className="flex justify-center gap-1.5">
                <button
                  onClick={() => setSets((s) => Math.max(1, s - 1))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-sky-400"
                >
                  -1
                </button>
                <button
                  onClick={() => setSets((s) => Math.min(20, s + 1))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-sky-400"
                >
                  +1
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>

      <div className="px-5 pt-2 pb-5 border-t border-white/10 bg-[#060608] shrink-0">
        <button
          onClick={handleBegin}
          className="w-full py-3.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(255,20,148,0.45)]"
          style={{ borderColor: MUSCLE_COLORS[muscle] }}
        >
          <Zap className="w-4 h-4 fill-current" /> Begin Live Workout <Zap className="w-4 h-4 fill-current" />
        </button>
      </div>
    </IosSheet>
  );
};
