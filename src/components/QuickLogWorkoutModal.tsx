import React, { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { IosSheet } from './MotionPrimitives';
import { EXERCISE_CATALOG, WORKOUT_SPLITS, inferMuscleGroup } from '../engines/exerciseCatalog';
import { db, safeUUID } from '../db/database';
import { useAppState } from '../context/AppStateContext';
import type { ExerciseLog, SetEntry, WorkoutSession } from '../types/models';

interface Props {
  initialSplit?: string;
  onClose: () => void;
}

export const QuickLogWorkoutModal: React.FC<Props> = ({ initialSplit = 'Push Day', onClose }) => {
  const { sessions, effectiveDate, reloadAll, showUndo, formatWeight } = useAppState();
  const [split, setSplit] = useState(initialSplit);
  const [selectedEx, setSelectedEx] = useState('Barbell Bench Press');
  const [sets, setSets] = useState<{ weightKg: number; reps: number }[]>(() => {
    // Auto-fill from last working set if available
    for (const s of sessions) {
      for (const ex of s.exercises) {
        if (ex.exerciseName === 'Barbell Bench Press' && ex.sets.length > 0) {
          const last = ex.sets[ex.sets.length - 1];
          return [{ weightKg: last.weightKg, reps: last.reps }];
        }
      }
    }
    return [{ weightKg: 60, reps: 8 }];
  });

  const selectExercise = (name: string) => {
    setSelectedEx(name);
    for (const s of sessions) {
      const ex = s.exercises.find((e) => e.exerciseName === name);
      if (ex && ex.sets.length > 0) {
        const last = ex.sets[ex.sets.length - 1];
        setSets([{ weightKg: last.weightKg, reps: last.reps }]);
        return;
      }
    }
    const cat = EXERCISE_CATALOG.find((e) => e.name === name);
    setSets([{ weightKg: cat?.defaultWeightKg ?? 40, reps: cat?.defaultReps ?? 8 }]);
  };

  const copyLastSet = () => {
    const last = sets[sets.length - 1] ?? { weightKg: 60, reps: 8 };
    setSets((prev) => [...prev, { ...last }]);
  };

  const saveSession = async () => {
    const clampedSets: SetEntry[] = sets.map((st, idx) => ({
      id: safeUUID(),
      setNumber: idx + 1,
      exerciseName: selectedEx,
      weightKg: Math.max(0, Math.min(1000, st.weightKg)),
      reps: Math.max(1, Math.min(500, Math.round(st.reps))),
      timestamp: effectiveDate.toISOString(),
      isCompleted: true,
      isPR: false,
      isWarmup: false,
      restSeconds: 90,
    }));

    const exLog: ExerciseLog = {
      id: safeUUID(),
      exerciseName: selectedEx,
      primaryMuscle: inferMuscleGroup(selectedEx),
      orderIndex: 0,
      sets: clampedSets,
    };

    const newSession: WorkoutSession = {
      id: safeUUID(),
      name: `${split} • ${selectedEx}`,
      date: effectiveDate.toISOString(),
      startedAt: effectiveDate.toISOString(),
      completedAt: effectiveDate.toISOString(),
      durationSeconds: clampedSets.length * 180,
      isCompleted: true,
      notes: '',
      exercises: [exLog],
    };

    await db.workoutSessions.add(newSession);
    await reloadAll();
    showUndo(`Logged ${clampedSets.length} sets of ${selectedEx}`, async () => {
      await db.workoutSessions.delete(newSession.id);
    });
    onClose();
  };

  return (
    <IosSheet onClose={onClose}>
      <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">
        <div className="flex items-center justify-between">
          <button onClick={onClose} className="text-sm font-semibold text-white/60">Cancel</button>
          <h2 className="text-base font-black">Quick Log Workout</h2>
          <button onClick={() => void saveSession()} className="text-sm font-black text-pink-400">Save</button>
        </div>

        {/* Split Selector */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black tracking-widest uppercase text-pink-400">Workout Split</label>
          <div className="grid grid-cols-2 gap-1.5">
            {WORKOUT_SPLITS.map((sp) => (
              <button
                key={sp.id}
                onClick={() => setSplit(sp.id)}
                className={`p-2.5 rounded-xl text-xs font-bold border text-left ${
                  split === sp.id ? 'bg-pink-500/15 border-pink-400 text-white' : 'bg-white/5 border-white/10 text-white/65'
                }`}
              >
                {sp.id}
              </button>
            ))}
          </div>
        </div>

        {/* Exercise Selector */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black tracking-widest uppercase text-pink-400">Exercise</label>
          <select
            value={selectedEx}
            onChange={(e) => selectExercise(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/15 text-sm font-bold text-white"
          >
            {EXERCISE_CATALOG.map((ex) => (
              <option key={ex.name} value={ex.name} className="bg-[#060609]">
                {ex.name} ({ex.primaryMuscle})
              </option>
            ))}
          </select>
        </div>

        {/* Sets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black tracking-widest uppercase text-pink-400">Sets</span>
            <button
              onClick={copyLastSet}
              className="flex items-center gap-1 text-xs font-bold text-cyan-400"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Last Set
            </button>
          </div>

          {sets.map((st, idx) => (
            <div key={idx} className="glass-card rounded-xl p-3 flex items-center gap-2">
              <span className="text-xs font-black text-white/45 w-7">#{idx + 1}</span>
              <div className="flex-1">
                <label className="text-[9px] text-white/45 block">KG</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={2.5}
                  value={st.weightKg}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(1000, Number(e.target.value) || 0));
                    setSets((prev) => prev.map((item, i) => (i === idx ? { ...item, weightKg: v } : item)));
                  }}
                  className="w-full bg-white/10 rounded-lg px-2.5 py-1.5 text-sm font-bold text-white"
                />
              </div>
              <div className="flex-1">
                <label className="text-[9px] text-white/45 block">REPS</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={st.reps}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(500, Number(e.target.value) || 1));
                    setSets((prev) => prev.map((item, i) => (i === idx ? { ...item, reps: v } : item)));
                  }}
                  className="w-full bg-white/10 rounded-lg px-2.5 py-1.5 text-sm font-bold text-white"
                />
              </div>
              {sets.length > 1 && (
                <button
                  onClick={() => setSets((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}

          <button
            onClick={copyLastSet}
            className="w-full py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-pink-400" /> Add Set ({formatWeight(sets[sets.length - 1]?.weightKg ?? 60)})
          </button>
        </div>

        <button
          onClick={() => void saveSession()}
          className="w-full py-3.5 rounded-2xl bg-pink-500 text-black font-black text-sm shadow-lg shadow-pink-500/30"
        >
          Save Workout Session
        </button>
      </div>
    </IosSheet>
  );
};
