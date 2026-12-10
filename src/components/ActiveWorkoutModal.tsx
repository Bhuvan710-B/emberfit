import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Flame, Mic, Minus, Plus, SkipForward, Timer, Trophy, Zap } from 'lucide-react';
import { EXERCISE_CATALOG, inferMuscleGroup } from '../engines/exerciseCatalog';
import { compareWithGhost, type GhostKind } from '../engines/ghostEngine';
import { clearWorkoutDraft, createWorkoutDraft, readWorkoutDraft, writeWorkoutDraft, type WorkoutDraft } from '../db/workoutDraft';
import { db, safeUUID } from '../db/database';
import { useAppState } from '../context/AppStateContext';
import { EmberAvatar } from './EmberAvatar';
import type { MuscleGroup, SetEntry, WorkoutSession } from '../types/models';

export interface LiveWorkoutConfig {
  exerciseName: string;
  muscle: MuscleGroup;
  weightKg: number;
  reps: number;
  sets: number;
}

interface Props {
  config: LiveWorkoutConfig;
  onOpenVoice?: () => void;
  onClose: () => void;
  onRestore: () => void;
}

export const ActiveWorkoutModal: React.FC<Props> = ({ config, onOpenVoice, onClose, onRestore }) => {
  const { sessions, reloadAll, setLiveIsland, showSuccess, showUndo } = useAppState();

  const [draft, setDraft] = useState(() => readWorkoutDraft() ?? createWorkoutDraft(config));
  const draftRef = useRef(draft);
  const finishing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [now, setNow] = useState(Date.now);
  const { exerciseName, ghostKind, gymMode } = draft;
  const muscle = inferMuscleGroup(exerciseName);
  const sets = draft.sets.filter(set => set.exerciseName === exerciseName);
  const [showPlates, setShowPlates] = useState(false);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const elapsedSec = Math.max(0, Math.floor((now - draft.startedAt) / 1000));
  const restRemaining = Math.max(0, Math.ceil((draft.restEndsAt - now) / 1000));

  function updateDraft(update: (value: WorkoutDraft) => WorkoutDraft) {
    if (finishing.current) return;
    const next = update(draftRef.current);
    draftRef.current = next;
    try { writeWorkoutDraft(next); setSaveError(''); }
    catch { setSaveError('Could not save this workout on your device. Keep the app open and free some browser storage.'); }
    setDraft(next);
  }
  useEffect(() => {
    try { writeWorkoutDraft(draftRef.current); }
    catch { setSaveError('Workout recovery is unavailable because browser storage could not be written.'); }
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('pageshow', tick); };
  }, []);

  useEffect(() => {
    const completed = sets.filter(set => set.isCompleted).length;
    setLiveIsland({ mode: 'workout', exerciseName,
      currentSet: Math.min(sets.length, completed + 1), totalSets: sets.length,
      isResting: restRemaining > 0, restEndTimeMs: restRemaining > 0 ? draft.restEndsAt : undefined });
  }, [draft, restRemaining, setLiveIsland]);

  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    if (gymMode && 'wakeLock' in navigator) {
      (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock
        .request('screen')
        .then((wl) => {
          lock = wl;
        })
        .catch(() => {});
    }
    return () => {
      void lock?.release();
    };
  }, [gymMode]);

  const ghost = compareWithGhost(exerciseName, sets, sessions, ghostKind);
  const completedSets = draft.sets.filter((s) => s.isCompleted);
  const totalVolumeKg = completedSets.reduce((a, s) => a + s.weightKg * s.reps, 0);

  // Race bar progress (0% -> 100%)
  const raceTarget = Math.max(1, ghost.ghostVolumeKg || sets.reduce((a, s) => a + s.weightKg * s.reps, 0));
  const racePct = Math.min(92, Math.max(4, Math.round((totalVolumeKg / raceTarget) * 90)));

  const toggleSetComplete = (id: string) => {
    const entry = draftRef.current.sets.find(set => set.id === id);
    updateDraft(value => ({ ...value, restEndsAt: entry?.isCompleted ? value.restEndsAt : Date.now() + 60000,
      sets: value.sets.map(set => set.id === id ? { ...set, isCompleted: !set.isCompleted, timestamp: new Date().toISOString() } : set) }));
    setNow(Date.now());
  };
  const updateSet = (id: string, patch: Partial<SetEntry>) => updateDraft(value => ({
    ...value, sets: value.sets.map(set => set.id === id ? { ...set, ...patch } : set),
  }));
  const addSetCopy = () => {
    const last = sets[sets.length - 1];
    updateDraft(value => ({ ...value, sets: [...value.sets, {
      id: safeUUID(), setNumber: sets.length + 1, exerciseName,
      weightKg: last?.weightKg ?? config.weightKg, reps: last?.reps ?? config.reps,
      timestamp: new Date().toISOString(), isCompleted: false, isPR: false, isWarmup: false, restSeconds: 60,
    }] }));
  };
  const finishWorkout = async () => {
    if (!completedSets.length || finishing.current) return;
    finishing.current = true;
    setSaving(true);
    try {
      const names = [...new Set(completedSets.map(set => set.exerciseName))];
      const session: WorkoutSession = {
        id: draft.id, name: names.length > 1 ? 'Live Workout' : `${names[0]} Live`,
        date: new Date(draft.startedAt).toISOString(), startedAt: new Date(draft.startedAt).toISOString(),
        completedAt: new Date().toISOString(), durationSeconds: Math.max(1, Math.floor((Date.now() - draft.startedAt) / 1000)),
        isCompleted: true, notes: '',
        exercises: names.map((name, index) => ({ id: `${draft.id}-${index}`, exerciseName: name,
          primaryMuscle: inferMuscleGroup(name), orderIndex: index,
          sets: completedSets.filter(set => set.exerciseName === name) })),
      };
      await db.transaction('rw', db.workoutSessions, db.ghostRaces, async () => {
        await db.workoutSessions.put(session);
        for (const name of names) {
          const race = compareWithGhost(name, completedSets.filter(set => set.exerciseName === name), sessions, ghostKind);
          if (race.status !== 'none') await db.ghostRaces.put({
            id: `${draft.id}-${name}`, date: session.completedAt!, exerciseName: name,
            didBeatGhost: race.status === 'ahead', volumeDeltaKg: race.deltaKg,
            beatenSetsCount: race.beatenSetsCount, totalSetsCount: race.totalSetsCount,
          });
        }
      });
      await reloadAll();
      clearWorkoutDraft();
      setLiveIsland({ mode: 'none' });
      showSuccess(`Saved ${completedSets.length} sets • ${Math.round(totalVolumeKg)} kg vol`);
      onClose();
    } catch {
      finishing.current = false;
      setSaving(false);
      setSaveError('Could not finish saving. Your draft is kept; please try again.');
    }
  };
  const discardWorkout = () => {
    try { clearWorkoutDraft(); }
    catch { setSaveError('Could not discard the saved draft. Please try again.'); return; }
    finishing.current = true;
    const snapshot = draftRef.current;
    setLiveIsland({ mode: 'none' });
    showUndo('Workout discarded', async () => { writeWorkoutDraft(snapshot); finishing.current = false; onRestore(); });
    onClose();
  };

  const fmt = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  // Plates calculator for first uncompleted set
  const refWeight = sets.find((s) => !s.isCompleted)?.weightKg ?? sets[0]?.weightKg ?? 60;
  const perSide = Math.max(0, (refWeight - 20) / 2);

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 32, stiffness: 340 }}
      className="fixed inset-0 z-50 bg-[#000000] flex flex-col max-w-[402px] mx-auto"
    >
      {/* Top Bar */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2">
        <button
          onClick={() => setConfirmDiscard(true)}
          className="px-4 py-2 rounded-full bg-white/10 border border-white/12 text-xs font-bold text-white"
        >
          Discard
        </button>

        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/[0.08] border border-white/12">
          <button
            onClick={() => updateDraft(value => ({ ...value, gymMode: !value.gymMode }))}
            className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
              gymMode ? 'bg-amber-400 text-black' : 'text-white/85'
            }`}
          >
            <Flame className="w-3.5 h-3.5" /> {gymMode ? 'Gym' : 'Normal'}
          </button>
          {onOpenVoice && (
            <button onClick={onOpenVoice} className="w-7 h-7 rounded-full bg-pink-500/20 flex items-center justify-center text-pink-400">
              <Mic className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            disabled={completedSets.length === 0 || saving}
            title={completedSets.length === 0 ? 'Complete a set before finishing' : undefined}
            onClick={() => void finishWorkout()}
            className="px-2.5 py-1 rounded-full text-xs font-black text-emerald-400"
          >
            {saving ? 'Saving…' : 'Finish'}
          </button>
        </div>
      </div>

      {saveError ? <p role="alert" className="px-4 pb-2 text-xs text-rose-300">{saveError}</p> : <p className="px-4 pb-2 text-[10px] text-white/50">Saved on this device · safe to lock or close</p>}
      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 space-y-4 pb-6">
        {/* Duration / Volume / Sets Done Bar */}
        <div className="glass-card rounded-2xl px-4 py-3 grid grid-cols-3 text-center">
          <div>
            <div className="text-[9px] font-black tracking-widest text-white/45 uppercase">Duration</div>
            <div className="text-lg font-black tabular-nums">{fmt(elapsedSec)}</div>
          </div>
          <div>
            <div className="text-[9px] font-black tracking-widest text-white/45 uppercase">Volume</div>
            <div className="text-lg font-black text-pink-500 tabular-nums">{Math.round(totalVolumeKg)} kg</div>
          </div>
          <div>
            <div className="text-[9px] font-black tracking-widest text-white/45 uppercase">Sets Done</div>
            <div className="text-lg font-black text-emerald-400 tabular-nums">{completedSets.length}</div>
          </div>
        </div>

        {/* Rest Timer Banner */}
        {restRemaining > 0 && (
          <div className="rounded-2xl p-3 bg-pink-500/15 border border-pink-400/40 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-black text-pink-300">
              <Timer className="w-4 h-4 animate-spin" />
              <span>Rest: {fmt(restRemaining)}</span>
            </div>
            <button
              onClick={() => updateDraft(value => ({ ...value, restEndsAt: 0 }))}
              className="px-3 py-1 rounded-full bg-pink-500 text-black text-xs font-black flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" /> Skip
            </button>
          </div>
        )}

        {/* Main Exercise Card */}
        <div className="glass-card rounded-3xl p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white">{exerciseName}</h2>
              <span className="text-xs font-bold text-cyan-400">{muscle}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={addSetCopy}
                className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold flex items-center gap-1"
              >
                <Copy className="w-3 h-3" /> Copy Set
              </button>
              <button
                onClick={() => setShowPlates((p) => !p)}
                className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold"
              >
                •• Plates
              </button>
              <button
                onClick={addSetCopy}
                className="whitespace-nowrap px-2.5 py-1 rounded-full bg-pink-500/20 text-pink-400 text-[11px] font-black"
              >
                + Set
              </button>
            </div>
          </div>

          {showPlates && (
            <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 text-xs text-white/80 flex justify-between">
              <span>Barbell (20 kg) + each side:</span>
              <span className="font-black text-cyan-300">{perSide.toFixed(1)} kg / side</span>
            </div>
          )}

          {/* GHOST LIFT Race Card */}
          <div className="rounded-2xl p-3.5 bg-amber-500/[0.06] border border-amber-400/25 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-cyan-300 uppercase">
                <Zap className="w-3.5 h-3.5" /> Ghost Lift
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-[10px] font-black text-amber-300">
                ● {ghost.status === 'ahead' ? 'Ahead' : ghost.status === 'behind' ? 'Chasing' : 'Neck & Neck'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-white/5">
              {([
                { k: 'last' as GhostKind, label: 'Last Session' },
                { k: 'best' as GhostKind, label: 'Best Session' },
                { k: 'avg3' as GhostKind, label: 'Average of 3' },
              ]).map((opt) => (
                <button
                  key={opt.k}
                  onClick={() => updateDraft(value => ({ ...value, ghostKind: opt.k }))}
                  className={`py-1.5 rounded-full text-[10px] font-bold transition ${
                    ghostKind === opt.k ? 'bg-white/15 text-white' : 'text-white/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Race Track */}
            <div className="relative h-11 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center px-3 overflow-hidden">
              <div className="absolute left-1/2 top-2 bottom-2 w-px bg-white/15" />
              <div
                className="transition-all duration-500 ease-out"
                style={{ transform: `translateX(${racePct * 2}px)` }}
              >
                <EmberAvatar stage="Flame" mood="Energized" size={28} />
              </div>
              <span className="ml-auto text-[9px] font-black tracking-widest text-white/30 uppercase">Finish</span>
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-amber-300">You: {Math.round(totalVolumeKg)} kg</span>
              <span className="text-white/55">
                {ghost.baseline?.sets[0]
                  ? `Ghost ${ghost.baseline.sets[0].weightKg} kg × ${ghost.baseline.sets[0].reps}`
                  : 'Setting Ghost'}
              </span>
              <span className="text-cyan-400">Ghost: {Math.round(ghost.ghostVolumeKg)} kg</span>
            </div>

            <div className="rounded-xl bg-amber-400/10 border border-amber-400/25 px-3 py-2 text-[11px] text-amber-100/90 flex items-center gap-2">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {ghost.status === 'ahead'
                  ? 'You passed your ghost! Keep pushing the pace!'
                  : ghost.status === 'behind'
                  ? 'Steady reps—chip away at your ghost on this next set.'
                  : 'Dead even with the ghost! Ready to take the lead?'}
              </span>
            </div>
          </div>

          {/* Sets with Per-Set Ghost Comparison */}
          <div className="space-y-3">
            {sets.map((set, idx) => {
              const gSet = ghost.baseline?.sets[idx];
              const deltaReps = gSet ? set.reps - gSet.reps : 0;
              return (
                <div key={set.id} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-white/10 text-[11px] font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>

                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step={2.5}
                      aria-label={`Weight for set ${idx + 1}`}
                      value={set.weightKg}
                      onChange={(e) => updateSet(set.id, { weightKg: Math.max(0, Number(e.target.value) || 0) })}
                      className={`w-16 text-center rounded-xl bg-white/10 font-black text-white ${
                        gymMode ? 'py-2.5 text-base' : 'py-1.5 text-sm'
                      }`}
                    />
                    <span className="text-xs text-white/50">kg</span>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => updateSet(set.id, { reps: Math.max(1, set.reps - 1) })}
                        className={`${gymMode ? 'w-9 h-9' : 'w-7 h-7'} rounded-lg bg-white/10 flex items-center justify-center`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-black tabular-nums">{set.reps}</span>
                      <button
                        onClick={() => updateSet(set.id, { reps: Math.min(500, set.reps + 1) })}
                        className={`${gymMode ? 'w-9 h-9' : 'w-7 h-7'} rounded-lg bg-white/10 flex items-center justify-center`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs text-white/50">reps</span>
                    </div>

                    <button
                      onClick={() => updateSet(set.id, { isPR: !set.isPR })}
                      className={`p-1.5 ${set.isPR ? 'text-amber-400' : 'text-white/25'}`}
                    >
                      <Trophy className="w-4 h-4" />
                    </button>

                    <button
                      aria-label={`${set.isCompleted ? 'Unmark' : 'Complete'} set ${idx + 1}`}
                      onClick={() => toggleSetComplete(set.id)}
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition ${
                        set.isCompleted
                          ? 'bg-emerald-400 border-emerald-400 text-black'
                          : 'border-white/30 text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>

                  {gSet && (
                    <div className="ml-8 px-3 py-1 rounded-lg bg-amber-400/10 border border-amber-400/20 text-[10px] font-bold flex items-center justify-between text-amber-300">
                      <span>
                        Set {idx + 1}: {set.weightKg} × {set.reps} &nbsp;|&nbsp; Ghost {gSet.weightKg} × {gSet.reps}
                      </span>
                      <span>{deltaReps === 0 ? 'Level' : deltaReps > 0 ? `+${deltaReps} rep` : `${deltaReps} rep`}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Add Exercise Movement */}
      <div className="p-4 border-t border-white/10">
        <button
          onClick={() => setShowAddExercise((v) => !v)}
          className="w-full py-3.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(255,20,148,0.4)]"
        >
          <Plus className="w-4 h-4" /> Add Exercise Movement
        </button>
        {showAddExercise && (
          <div className="mt-2 max-h-40 overflow-y-auto glass-card rounded-2xl p-2 space-y-1">
            {EXERCISE_CATALOG.map((ex) => (
              <button
                key={ex.name}
                onClick={() => {
                  updateDraft(value => ({ ...value, exerciseName: ex.name, restEndsAt: 0,
                    sets: value.sets.some(set => set.exerciseName === ex.name) ? value.sets : [...value.sets, {
                      id: safeUUID(), setNumber: 1, exerciseName: ex.name, weightKg: ex.defaultWeightKg,
                      reps: ex.defaultReps, timestamp: new Date().toISOString(), isCompleted: false,
                      isPR: false, isWarmup: false, restSeconds: 60,
                    }] }));
                  setShowAddExercise(false);
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-bold flex justify-between"
              >
                <span>{ex.name}</span>
                <span className="text-white/45">{ex.primaryMuscle}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {confirmDiscard && (
        <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-6">
          <div className="glass-card rounded-3xl p-5 max-w-xs w-full space-y-4 text-center">
            <h3 className="text-lg font-black">Discard Workout?</h3>
            <p className="text-xs text-white/65">Are you sure? You can still tap Undo right after if you change your mind.</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmDiscard(false)} className="py-2.5 rounded-xl bg-white/10 text-xs font-bold">
                Keep Lifting
              </button>
              <button onClick={discardWorkout} className="py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold">
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
