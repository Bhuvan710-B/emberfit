import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Calendar, ChevronRight, Clock, Dumbbell, Flame, Footprints, Maximize2, Minus, PencilLine, Play, Plus, RotateCw, Shield, SlidersHorizontal, Trash2, User } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { evaluateMuscleRecovery, type MuscleRecoveryStatus } from '../engines/muscleEngine';
import { MuscleDetailModal } from '../components/MuscleDetailModal';
import { calculateStreakInfo, startOfDayKey } from '../engines/emberEngine';
import { MUSCLE_COLORS, type MuscleGroup, type WorkoutSession } from '../types/models';
import { db } from '../db/database';

interface Props {
  onStartLive: (exercise?: string) => void;
  onQuickLog: (split?: string) => void;
}

export const WorkoutsView: React.FC<Props> = ({ onStartLive, onQuickLog }) => {
  const { sessions, ghostRaces, effectiveDate, reloadAll, showUndo, showSuccess, formatWeight } = useAppState();
  const [segment, setSegment] = useState<'sessions' | 'muscles'>('sessions');
  const [bodySide, setBodySide] = useState<'front' | 'back'>('front');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleRecoveryStatus | null>(null);
  const [editingSession, setEditingSession] = useState<WorkoutSession | null>(null);
  const [selectedHeatKey, setSelectedHeatKey] = useState<string>(() => startOfDayKey(effectiveDate));
  const [showGhostExercises, setShowGhostExercises] = useState(false);

  const recoveryList = evaluateMuscleRecovery(sessions, effectiveDate);
  const byMuscle = Object.fromEntries(recoveryList.map((r) => [r.muscle, r])) as Record<MuscleGroup, MuscleRecoveryStatus>;

  const frontMuscles: { muscle: MuscleGroup; x: number; y: number; w: number; h: number }[] = [
    { muscle: 'Shoulders', x: 50, y: 62, w: 100, h: 24 },
    { muscle: 'Chest', x: 64, y: 90, w: 72, h: 32 },
    { muscle: 'Biceps', x: 14, y: 92, w: 44, h: 42 },
    { muscle: 'Core', x: 72, y: 128, w: 56, h: 46 },
    { muscle: 'Legs', x: 60, y: 184, w: 80, h: 86 },
  ];

  const backMuscles: { muscle: MuscleGroup; x: number; y: number; w: number; h: number }[] = [
    { muscle: 'Shoulders', x: 50, y: 62, w: 100, h: 24 },
    { muscle: 'Back', x: 64, y: 90, w: 72, h: 54 },
    { muscle: 'Triceps', x: 14, y: 92, w: 44, h: 42 },
    { muscle: 'Glutes', x: 64, y: 150, w: 72, h: 32 },
    { muscle: 'Legs', x: 60, y: 188, w: 80, h: 82 },
  ];

  const streakInfo = calculateStreakInfo(sessions, effectiveDate);
  const ghostWins = ghostRaces.filter((g) => g.didBeatGhost).length;
  const ghostWinRate = ghostRaces.length > 0 ? Math.round((ghostWins / ghostRaces.length) * 100) : 0;
  const totalGhostEdge = Math.round(ghostRaces.reduce((acc, g) => acc + g.volumeDeltaKg, 0));

  // 28-day (4 weeks) Heat Map
  const todayKey = startOfDayKey(effectiveDate);
  const completedByDay = new Map<string, WorkoutSession[]>();
  sessions
    .filter((s) => s.isCompleted)
    .forEach((s) => {
      const k = startOfDayKey(new Date(s.date));
      completedByDay.set(k, [...(completedByDay.get(k) ?? []), s]);
    });

  const heatDays = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(effectiveDate);
    d.setDate(d.getDate() - (27 - i));
    const key = startOfDayKey(d);
    return {
      key,
      date: d,
      active: completedByDay.has(key),
      isToday: key === todayKey,
    };
  });

  const selectedDayObj = heatDays.find((d) => d.key === selectedHeatKey) ?? heatDays[heatDays.length - 1];
  const selectedDaySessions = completedByDay.get(selectedDayObj.key) ?? [];

  // Weekly Volume Progression (Mon-Sun of current week)
  const dayOfWeek = (effectiveDate.getDay() + 6) % 7; // Mon=0..Sun=6
  const monday = new Date(effectiveDate);
  monday.setDate(monday.getDate() - dayOfWeek);
  const weekBars = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = startOfDayKey(d);
    const vol = (completedByDay.get(key) ?? []).reduce(
      (sum, s) => sum + s.exercises.reduce((es, ex) => es + ex.sets.reduce((ss, st) => ss + st.weightKg * st.reps, 0), 0),
      0
    );
    return {
      label: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
      vol: Math.round(vol),
    };
  });
  const totalWeekVol = weekBars.reduce((s, b) => s + b.vol, 0);
  const maxYAxis = Math.max(1500, Math.ceil(Math.max(...weekBars.map((b) => b.vol), 1500) / 500) * 500);

  const saveEditedSession = async () => {
    if (!editingSession) return;
    await db.workoutSessions.put(editingSession);
    await reloadAll();
    setEditingSession(null);
    showSuccess('Workout updated');
  };

  const deleteSession = async (session: WorkoutSession) => {
    await db.workoutSessions.delete(session.id);
    await reloadAll();
    setEditingSession(null);
    showUndo(`Deleted ${session.name}`, async () => {
      await db.workoutSessions.add(session);
    });
  };

  return (
    <div className="space-y-4 pb-40">
      {/* Header Title: centered "Workouts" on Sessions, bold left-aligned "Muscles & Splits" on Muscles */}
      {segment === 'sessions' ? (
        <div className="text-center pt-1">
          <h1 className="text-base font-bold text-white">Workouts</h1>
        </div>
      ) : (
        <div className="pt-1">
          <h1 className="text-[31px] font-black tracking-tight text-white leading-tight">
            Muscles &amp; Splits
          </h1>
        </div>
      )}

      {/* Pill Segment Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/[0.06] border border-white/10">
        {(['sessions', 'muscles'] as const).map((seg) => {
          const active = segment === seg;
          return (
            <button
              key={seg}
              onClick={() => setSegment(seg)}
              className="relative py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5"
            >
              {active && (
                <motion.div
                  layoutId="workoutsSegment"
                  transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#FF1494]"
                />
              )}
              <span className={`relative z-10 flex items-center gap-1.5 ${active ? 'text-black font-black' : 'text-white/80'}`}>
                {seg === 'sessions' ? (
                  <>
                    <Flame className="w-3.5 h-3.5" /> Sessions
                  </>
                ) : (
                  <>
                    <Dumbbell className="w-3.5 h-3.5" /> Muscles &amp; Recovery
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {segment === 'sessions' ? (
        <div className="space-y-4">
          {/* GHOST LIFT TREND Card */}
          <div
            className="rounded-3xl p-4 border border-sky-400/25 space-y-3"
            style={{ background: 'linear-gradient(145deg, rgba(16, 26, 38, 0.72), rgba(4, 6, 10, 0.96))' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black tracking-[0.12em] text-sky-400 uppercase flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> Ghost Lift Trend
              </span>
              <button
                onClick={() => setShowGhostExercises((v) => !v)}
                className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-semibold text-white/85 flex items-center gap-1"
              >
                <SlidersHorizontal className="w-3 h-3" /> Choose Exercises
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                  <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="5" />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={`${(Math.max(4, ghostWinRate) / 100) * 163.3} 163.3`}
                  />
                </svg>
                <span className="absolute text-sm font-black tabular-nums">{ghostWinRate}%</span>
              </div>

              <div className="min-w-0 space-y-1">
                <div className="text-xs font-bold leading-snug text-white">
                  {ghostRaces.length === 0
                    ? 'No completed Ghost races yet. Start lifting to track your win trend!'
                    : `${ghostWins} of ${ghostRaces.length} Ghost races won!`}
                </div>
                <div className="text-[11px] text-white/55">
                  {ghostRaces.length === 0
                    ? 'Beat your past volume to climb the leaderboard'
                    : `${totalGhostEdge >= 0 ? '+' : ''}${totalGhostEdge} kg total volume vs past self`}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[9px] font-black tracking-[0.14em] text-white/45 uppercase">Recent Races</div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {(ghostRaces.length > 0
                  ? ghostRaces.slice(0, 4).map((g) => ({
                      label: g.exerciseName,
                      delta: `${g.volumeDeltaKg >= 0 ? '+' : ''}${Math.round(g.volumeDeltaKg)}kg`,
                      win: g.didBeatGhost,
                    }))
                  : [
                      { label: 'Romanian Deadlift', delta: '+150kg', win: true },
                      { label: 'Barbell Squat', delta: '-40kg', win: false },
                    ]
                ).map((r, i) => (
                  <span
                    key={i}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black ${r.win ? 'bg-emerald-500 text-black' : 'bg-orange-400 text-black'}`}>
                      {r.win ? '✓' : '↗'}
                    </span>
                    <span className="text-white">{r.label}</span>
                    <span className={r.win ? 'text-emerald-400' : 'text-amber-400'}>{r.delta}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Primary START LIVE WORKOUT Card */}
          <button
            onClick={() => onStartLive('Barbell Bench Press')}
            className="w-full px-4 py-4 rounded-3xl bg-gradient-to-r from-[#FF1494] to-[#E11D48] text-white flex items-center justify-between shadow-[0_12px_32px_rgba(255,20,148,0.38)]"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center shrink-0">
                <Play className="w-5 h-5 text-[#FF1494] fill-current ml-0.5" />
              </div>
              <div className="text-left">
                <div className="text-[15px] font-black tracking-wide uppercase">Start Live Workout</div>
                <div className="text-xs text-white/85">Real-time sets, weights &amp; rest countdown</div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-white/80 shrink-0" />
          </button>

          {/* Secondary Quick Log Pill */}
          <button
            onClick={() => onQuickLog('Push Day')}
            className="w-full glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <PencilLine className="w-4 h-4 text-[#FF1494]" />
              <span className="text-sm font-bold text-white">Or Log Completed Session After Gym</span>
            </div>
            <ChevronRight className="w-4 h-4 text-white/45" />
          </button>

          {/* TRAINING HEAT MAP (4 WEEKS) */}
          <div className="glass-card rounded-3xl p-4 space-y-3 border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black tracking-wider uppercase flex items-center gap-1.5 text-white">
                <Calendar className="w-3.5 h-3.5 text-[#FF1494]" /> Training Heat Map (4 Weeks)
              </span>
              <span className="text-xs font-bold text-orange-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 fill-current" /> {streakInfo.streak} Day Streak
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {heatDays.map((d) => {
                const isSelected = d.key === selectedDayObj.key;
                return (
                  <button
                    key={d.key}
                    onClick={() => setSelectedHeatKey(d.key)}
                    aria-label={d.key}
                    className={`h-7 rounded-md transition ${
                      d.active
                        ? 'bg-[#831843] border border-[#FF1494]/60'
                        : 'bg-white/[0.08]'
                    } ${isSelected || d.isToday ? 'ring-2 ring-white' : ''}`}
                  />
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">
                    {selectedDayObj.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  {selectedDayObj.isToday && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FF1494]/25 text-[#FF1494] text-[9px] font-black uppercase">
                      Today
                    </span>
                  )}
                </div>
                <span className="text-xs text-white/45">
                  {selectedDaySessions.length > 0 ? selectedDaySessions[0].name : 'Rest Day'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-white/45">
                  {selectedDaySessions.length > 0
                    ? `${selectedDaySessions.length} session(s) logged`
                    : 'No workout recorded on this date.'}
                </span>
                <button
                  onClick={() => onQuickLog('Push Day')}
                  className="text-[#FF1494] font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Log Past Workout
                </button>
              </div>
            </div>
          </div>

          {/* Weekly Volume Progression */}
          <div className="glass-card rounded-3xl p-4 space-y-3 border border-white/10">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[13.5px] font-black text-white whitespace-nowrap tracking-tight">Weekly Volume Progression</h2>
                <div className="text-xs font-bold text-emerald-400 whitespace-nowrap">{totalWeekVol.toLocaleString()} kg logged this week</div>
              </div>
              <div className="flex items-center gap-2.5 text-[10px] font-semibold text-white/60 shrink-0 pt-0.5">
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-[#FF1494]" /> This Week
                </span>
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-white/30" /> Last Week
                </span>
              </div>
            </div>

            <div className="flex gap-2 items-stretch">
              <div className="flex-1 relative h-32 border-b border-white/10">
                {/* Gridlines */}
                {[0, 33, 66, 100].map((pos) => (
                  <div key={pos} className="absolute inset-x-0 border-t border-white/[0.06]" style={{ bottom: `${pos}%` }} />
                ))}
                <div className="relative z-10 h-full flex items-end justify-between px-2">
                  {weekBars.map((b) => (
                    <div key={b.label} className="flex-1 flex flex-col items-center h-full justify-end">
                      <div
                        className="w-3 rounded-t-full bg-[#FF1494] transition-all duration-500"
                        style={{ height: b.vol > 0 ? `${Math.max(8, (b.vol / maxYAxis) * 100)}%` : '0%' }}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col justify-between text-[10px] text-white/45 py-0.5 tabular-nums">
                <span>{maxYAxis.toLocaleString()}</span>
                <span>{Math.round((maxYAxis * 2) / 3).toLocaleString()}</span>
                <span>{Math.round(maxYAxis / 3).toLocaleString()}</span>
                <span>0</span>
              </div>
            </div>
            <div className="flex justify-between px-2 pr-10 text-[10px] text-white/45">
              {weekBars.map((b) => (
                <span key={b.label}>{b.label}</span>
              ))}
            </div>
          </div>

          {/* Recent Logged Sessions */}
          <div className="space-y-2.5">
            <h2 className="text-base font-black text-white">Recent Logged Sessions</h2>
            {sessions.every((session) => !session.isCompleted) && (
              <div className="glass-card rounded-2xl p-5 text-center">
                <p className="font-bold">No Completed Sessions Yet</p>
                <p className="mt-1 text-xs text-white/55">Log a completed workout to record your session.</p>
              </div>
            )}
            {sessions.filter((session) => session.isCompleted).map((sess) => {
              const exercises = [...sess.exercises].sort((a, b) => a.orderIndex - b.orderIndex);
              const muscles = [...new Set(exercises.map((exercise) => exercise.primaryMuscle))];
              const sets = exercises.flatMap((exercise) => exercise.sets);
              const completed = sets.filter((set) => set.isCompleted);
              const countedSets = completed.length ? completed : sets;
              const volume = countedSets.reduce((sum, set) => sum + set.weightKg * set.reps, 0);
              const mins = Math.max(1, Math.round(sess.durationSeconds / 60));
              return (
                <button
                  key={sess.id}
                  onClick={() => setEditingSession(structuredClone(sess))}
                  className="w-full text-left glass-card rounded-3xl p-4 space-y-2.5 border border-white/10 hover:border-[#FF1494]/40 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-black text-white">{sess.name}</div>
                      <div className="text-[11px] text-white/45">
                        {new Date(sess.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}{' '}
                        at {new Date(sess.date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/8 text-[11px] font-semibold text-white/75 flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" /> {mins} min
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {muscles.map((muscle) => (
                      <span key={muscle} className="rounded-full bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-300">● {muscle}</span>
                    ))}
                  </div>
                  {exercises.slice(0, 3).map((exercise) => {
                    const weight = Math.max(0, ...exercise.sets.map((set) => set.weightKg));
                    return (
                      <div key={exercise.id} className="flex justify-between gap-2 text-xs text-white/80">
                        <span>• {exercise.exerciseName}</span>
                        <span className="shrink-0 text-white/55">{exercise.sets.length} {exercise.sets.length === 1 ? 'set' : 'sets'}{weight > 0 && ` • ${weight}kg`}</span>
                      </div>
                    );
                  })}
                  {exercises.length > 3 && <p className="text-xs text-white/50">+{exercises.length - 3} more exercises</p>}
                  <div className="flex justify-between border-t border-white/10 pt-2 text-xs font-bold">
                    <span className="text-green-400">{countedSets.length} {countedSets.length === 1 ? 'set' : 'sets'}</span>
                    <span className="text-pink-400">{Math.trunc(volume).toLocaleString()} kg volume</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* ANTERIOR / POSTERIOR CHAIN Header */}
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#F97316]">
              {bodySide === 'front' ? 'ANTERIOR CHAIN (FRONT)' : 'POSTERIOR CHAIN (BACK)'}
            </span>
            <button
              onClick={() => setBodySide((b) => (b === 'front' ? 'back' : 'front'))}
              className="px-3 py-1 rounded-full bg-[#23150e] border border-[#F97316]/30 text-[#F97316] text-[11px] font-semibold flex items-center gap-1.5"
            >
              <RotateCw className="w-3 h-3" /> Flip to {bodySide === 'front' ? 'Back' : 'Front'}
            </button>
          </div>

          {/* Interactive Anatomical Chain Map Card */}
          <div className="rounded-[28px] bg-[#141416] border border-[#F97316]/35 shadow-[0_0_40px_rgba(249,115,22,0.12)] p-4 relative overflow-hidden">
            <div className="relative h-[280px] w-full flex items-center justify-center">
              {/* Faint wireframe human silhouette matching native */}
              <svg viewBox="0 0 220 280" className="h-full w-auto pointer-events-none">
                <circle cx="110" cy="28" r="18" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
                <ellipse cx="110" cy="105" rx="44" ry="52" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
                <rect x="76" y="156" width="28" height="106" rx="14" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
                <rect x="116" y="156" width="28" height="106" rx="14" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
              </svg>

              {/* Circular Glowing Muscle Nodes */}
              {(bodySide === 'front'
                ? [
                    { muscle: 'Shoulders' as MuscleGroup, style: { left: '24%', top: '23%' }, Icon: Maximize2 },
                    { muscle: 'Shoulders' as MuscleGroup, style: { right: '24%', top: '23%' }, Icon: Maximize2 },
                    { muscle: 'Biceps' as MuscleGroup, style: { left: '16%', top: '39%' }, Icon: User },
                    { muscle: 'Biceps' as MuscleGroup, style: { right: '16%', top: '39%' }, Icon: User },
                    { muscle: 'Chest' as MuscleGroup, style: { left: '50%', top: '30%', transform: 'translateX(-50%)' }, Icon: Shield },
                    { muscle: 'Core' as MuscleGroup, style: { left: '50%', top: '48%', transform: 'translateX(-50%)' }, Icon: Plus },
                    { muscle: 'Legs' as MuscleGroup, style: { left: '34%', top: '67%' }, Icon: Footprints },
                    { muscle: 'Legs' as MuscleGroup, style: { right: '34%', top: '67%' }, Icon: Footprints },
                  ]
                : [
                    { muscle: 'Shoulders' as MuscleGroup, style: { left: '24%', top: '23%' }, Icon: Maximize2 },
                    { muscle: 'Shoulders' as MuscleGroup, style: { right: '24%', top: '23%' }, Icon: Maximize2 },
                    { muscle: 'Triceps' as MuscleGroup, style: { left: '16%', top: '39%' }, Icon: Dumbbell },
                    { muscle: 'Triceps' as MuscleGroup, style: { right: '16%', top: '39%' }, Icon: Dumbbell },
                    { muscle: 'Back' as MuscleGroup, style: { left: '50%', top: '30%', transform: 'translateX(-50%)' }, Icon: Dumbbell },
                    { muscle: 'Glutes' as MuscleGroup, style: { left: '50%', top: '48%', transform: 'translateX(-50%)' }, Icon: Flame },
                    { muscle: 'Legs' as MuscleGroup, style: { left: '34%', top: '67%' }, Icon: Footprints },
                    { muscle: 'Legs' as MuscleGroup, style: { right: '34%', top: '67%' }, Icon: Footprints },
                  ]
              ).map((node, idx) => {
                const st = byMuscle[node.muscle];
                const pct = Math.round((st?.recoveryPercentage ?? 1) * 100);
                const nodeTone =
                  pct >= 85
                    ? 'bg-emerald-500/25 border-emerald-400/60 shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                    : pct >= 50
                    ? 'bg-amber-500/25 border-amber-400/60 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                    : 'bg-rose-500/25 border-rose-400/60 shadow-[0_0_16px_rgba(244,63,94,0.45)]';
                const NodeIcon = node.Icon;
                return (
                  <button
                    key={`${node.muscle}-${idx}`}
                    onClick={() => setSelectedMuscle(st)}
                    style={node.style}
                    className={`absolute w-11 h-11 rounded-full border flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${nodeTone}`}
                  >
                    <NodeIcon className="w-3 h-3 text-emerald-300" />
                    <span className="text-[9px] font-black text-white leading-none tabular-nums">{pct}%</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend Row */}
          <div className="flex items-center justify-center gap-5 text-[10.5px] font-medium text-white/75">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#22C55E]" /> Ready (&gt;85%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Recovering
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" /> Fatigued (&lt;50%)
            </span>
          </div>

          {/* TRAINING SPLITS */}
          <div className="space-y-2.5 pt-1">
            <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#F97316] px-0.5">
              TRAINING SPLITS
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {[
                { name: 'Push Day', sub: 'Chest, Delts & Triceps', bg: 'bg-[#F97316]', Icon: ArrowUpRight },
                { name: 'Pull Day', sub: 'Back, Biceps & Lats', bg: 'bg-[#0EA5E9]', Icon: ArrowDownLeft },
                { name: 'Leg Day', sub: 'Quads, Hamstrings & Glutes', bg: 'bg-[#10B981]', Icon: Footprints },
              ].map((sp) => {
                const SplitIcon = sp.Icon;
                return (
                  <button
                    key={sp.name}
                    onClick={() => onQuickLog(sp.name)}
                    className="min-w-[178px] rounded-2xl bg-[#111114] border border-white/10 p-3.5 text-left space-y-1.5 hover:border-white/20 transition shrink-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-full ${sp.bg} flex items-center justify-center text-black`}>
                        <SplitIcon className="w-3 h-3 stroke-[2.75]" />
                      </span>
                      <span className="text-sm font-bold text-white">{sp.name}</span>
                    </div>
                    <div className="text-[11px] text-white/50 truncate">{sp.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* All Muscle Groups (8) */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[15px] font-black text-white">All Muscle Groups (8)</h2>
              <button
                onClick={() => onQuickLog()}
                className="text-xs font-bold text-[#F97316] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Log Workout
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { muscle: 'Chest' as MuscleGroup, label: 'Chest', color: '#F43F5E', border: 'border-rose-500/20', Icon: Shield },
                { muscle: 'Back' as MuscleGroup, label: 'Back', color: '#38BDF8', border: 'border-sky-500/20', Icon: Dumbbell },
                { muscle: 'Shoulders' as MuscleGroup, label: 'Shoulders', color: '#FB923C', border: 'border-orange-500/20', Icon: Maximize2 },
                { muscle: 'Biceps' as MuscleGroup, label: 'Biceps', color: '#C084FC', border: 'border-purple-500/20', Icon: User },
                { muscle: 'Triceps' as MuscleGroup, label: 'Triceps', color: '#818CF8', border: 'border-indigo-500/20', Icon: Dumbbell },
                { muscle: 'Legs' as MuscleGroup, label: 'Legs', color: '#4ADE80', border: 'border-emerald-500/20', Icon: Footprints },
                { muscle: 'Core' as MuscleGroup, label: 'Core & Abs', color: '#FACC15', border: 'border-yellow-500/20', Icon: Plus },
                { muscle: 'Glutes' as MuscleGroup, label: 'Glutes', color: '#FB7185', border: 'border-pink-500/20', Icon: Flame },
              ].map((item) => {
                const st = byMuscle[item.muscle];
                const pct = Math.round((st?.recoveryPercentage ?? 1) * 100);
                const statusText = pct >= 85 ? 'Ready to train' : pct >= 50 ? 'Recovering' : 'Fatigued';
                const statusColor = pct >= 85 ? 'text-[#22C55E]' : pct >= 50 ? 'text-[#F59E0B]' : 'text-[#EF4444]';
                const dotColor = pct >= 85 ? 'bg-[#22C55E]' : pct >= 50 ? 'bg-[#F59E0B]' : 'bg-[#EF4444]';
                const CardIcon = item.Icon;
                return (
                  <button
                    key={item.muscle}
                    onClick={() => setSelectedMuscle(st)}
                    className={`rounded-2xl bg-[#111114] border ${item.border} p-3.5 text-left space-y-2 hover:bg-white/[0.04] transition`}
                  >
                    <div className="flex items-center justify-between">
                      <CardIcon className="w-4 h-4" style={{ color: item.color }} />
                      <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                    </div>
                    <div>
                      <div className="text-sm font-black text-white">{item.label}</div>
                      <div className={`text-[11px] font-medium mt-0.5 ${statusColor}`}>{statusText}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Ghost Exercise Picker Info Modal */}
      {showGhostExercises && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-black border border-white/10 p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-black">Ghost Tracked Exercises</h3>
              <button onClick={() => setShowGhostExercises(false)} className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold">
                Done
              </button>
            </div>
            <p className="text-xs text-white/60">
              Every completed working set automatically creates a Ghost baseline for your next Live Workout.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {['Barbell Bench Press', 'Barbell Squat', 'Barbell Deadlift', 'Overhead Press'].map((ex) => (
                <button
                  key={ex}
                  onClick={() => {
                    setShowGhostExercises(false);
                    onStartLive(ex);
                  }}
                  className="px-3 py-1.5 rounded-full bg-sky-400/15 border border-sky-400/30 text-sky-300 text-xs font-bold"
                >
                  Race {ex}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Muscle Detail Modal */}
      {selectedMuscle && (
        <MuscleDetailModal
          status={selectedMuscle}
          sessions={sessions}
          effectiveDate={effectiveDate}
          onClose={() => setSelectedMuscle(null)}
          onLogWorkout={(sp) => onQuickLog(sp)}
        />
      )}

      {/* Session Detail / Edit / Delete Modal */}
      {editingSession && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl bg-black border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <button onClick={() => setEditingSession(null)} className="text-xs font-bold text-white/60">
                Cancel
              </button>
              <h3 className="text-sm font-black truncate px-2">{editingSession.name}</h3>
              <button onClick={() => void saveEditedSession()} className="px-3 py-1 rounded-full bg-pink-500 text-black text-xs font-black">
                Save
              </button>
            </div>

            {editingSession.exercises.map((ex, exIdx) => (
              <div key={ex.id} className="glass-card rounded-2xl p-3.5 space-y-2.5">
                <div className="text-sm font-bold text-pink-400">{ex.exerciseName}</div>
                {ex.sets.map((st, sIdx) => (
                  <div key={st.id} className="flex items-center justify-between gap-2 text-xs bg-white/5 rounded-xl px-3 py-2">
                    <span className="text-white/55 font-bold">#{sIdx + 1}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const next = structuredClone(editingSession);
                          next.exercises[exIdx].sets[sIdx].weightKg = Math.max(0, st.weightKg - 2.5);
                          setEditingSession(next);
                        }}
                        className="w-6 h-6 rounded bg-white/10 flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold min-w-[54px] text-center">{formatWeight(st.weightKg)}</span>
                      <button
                        onClick={() => {
                          const next = structuredClone(editingSession);
                          next.exercises[exIdx].sets[sIdx].weightKg = Math.min(1000, st.weightKg + 2.5);
                          setEditingSession(next);
                        }}
                        className="w-6 h-6 rounded bg-white/10 flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const next = structuredClone(editingSession);
                          next.exercises[exIdx].sets[sIdx].reps = Math.max(1, st.reps - 1);
                          setEditingSession(next);
                        }}
                        className="w-6 h-6 rounded bg-white/10 flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold min-w-[36px] text-center">{st.reps}r</span>
                      <button
                        onClick={() => {
                          const next = structuredClone(editingSession);
                          next.exercises[exIdx].sets[sIdx].reps = Math.min(500, st.reps + 1);
                          setEditingSession(next);
                        }}
                        className="w-6 h-6 rounded bg-white/10 flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}

            <button
              onClick={() => void deleteSession(editingSession)}
              className="w-full py-3 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" /> Delete Workout (Undoable)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
