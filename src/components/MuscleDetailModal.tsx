import React, { useState } from 'react';
import { CheckCircle2, Dumbbell, Flame, Footprints, Maximize2, Plus, Shield, User } from 'lucide-react';
import type { MuscleRecoveryStatus } from '../engines/muscleEngine';
import { recommendedSplitForMuscle } from '../engines/exerciseCatalog';
import type { MuscleGroup, WorkoutSession } from '../types/models';

interface Props {
  status: MuscleRecoveryStatus;
  sessions: WorkoutSession[];
  effectiveDate: Date;
  onClose: () => void;
  onLogWorkout: (split: string) => void;
}

const MUSCLE_META: Record<
  MuscleGroup,
  { label: string; color: string; tint: string; anatomy: string; Icon: React.FC<{ className?: string; style?: React.CSSProperties }> }
> = {
  Chest: {
    label: 'Chest',
    color: '#F43F5E',
    tint: 'rgba(244, 63, 94, 0.16)',
    anatomy: 'Pectoralis Major & Minor. Essential for pushing movements and upper-body mass.',
    Icon: Shield,
  },
  Back: {
    label: 'Back',
    color: '#38BDF8',
    tint: 'rgba(56, 189, 248, 0.16)',
    anatomy: 'Latissimus Dorsi, Rhomboids & Trapezius. Drives pulling strength, posture, and spinal stability.',
    Icon: Dumbbell,
  },
  Shoulders: {
    label: 'Shoulders',
    color: '#FB923C',
    tint: 'rgba(251, 146, 60, 0.16)',
    anatomy: 'Anterior, Lateral & Posterior Deltoids. Powers overhead pressing and upper-arm mobility.',
    Icon: Maximize2,
  },
  Biceps: {
    label: 'Biceps',
    color: '#C084FC',
    tint: 'rgba(192, 132, 252, 0.16)',
    anatomy: 'Biceps Brachii & Brachialis. Primary elbow flexors and forearm supinators.',
    Icon: User,
  },
  Triceps: {
    label: 'Triceps',
    color: '#818CF8',
    tint: 'rgba(129, 140, 248, 0.16)',
    anatomy: 'Long, Lateral & Medial Heads. Drives elbow extension and heavy pressing lockouts.',
    Icon: Dumbbell,
  },
  Legs: {
    label: 'Legs',
    color: '#4ADE80',
    tint: 'rgba(74, 222, 128, 0.16)',
    anatomy: 'Quadriceps, Hamstrings & Calves. Foundation for lower-body force, sprinting, and squat strength.',
    Icon: Footprints,
  },
  Core: {
    label: 'Core & Abs',
    color: '#FACC15',
    tint: 'rgba(250, 204, 21, 0.16)',
    anatomy: 'Rectus Abdominis, Obliques & Transverse Abdominis. Stabilizes torso and transfers force.',
    Icon: Plus,
  },
  Glutes: {
    label: 'Glutes',
    color: '#FB7185',
    tint: 'rgba(251, 113, 133, 0.16)',
    anatomy: 'Gluteus Maximus, Medius & Minimus. Primary hip extensors and pelvic stabilizers.',
    Icon: Flame,
  },
};

export const MuscleDetailModal: React.FC<Props> = ({
  status,
  sessions,
  effectiveDate,
  onClose,
  onLogWorkout,
}) => {
  const [projHours, setProjHours] = useState(0);
  const meta = MUSCLE_META[status.muscle];
  const HeroIcon = meta.Icon;

  // Weekly hypertrophy sets (last 7 days)
  const sevenDaysAgo = effectiveDate.getTime() - 7 * 24 * 3600 * 1000;
  let weeklySets = 0;
  let lastTrainedMs: number | null = null;

  const recentSets: {
    id: string;
    exerciseName: string;
    setNumber: number;
    date: Date;
    weight: number;
    reps: number;
  }[] = [];

  for (const sess of sessions) {
    const sessDate = new Date(sess.date);
    const sessMs = sessDate.getTime();
    for (const ex of sess.exercises) {
      if (ex.primaryMuscle !== status.muscle) continue;
      if (lastTrainedMs === null || sessMs > lastTrainedMs) {
        lastTrainedMs = sessMs;
      }
      const completed = ex.sets.filter((s) => s.isCompleted);
      const activeSets = completed.length > 0 ? completed : ex.sets;
      if (sessMs >= sevenDaysAgo) {
        weeklySets += activeSets.length;
      }
      activeSets.forEach((s, idx) => {
        recentSets.push({
          id: `${sess.id}-${ex.id}-${s.id}`,
          exerciseName: ex.exerciseName,
          setNumber: idx + 1,
          date: sessDate,
          weight: s.weightKg,
          reps: s.reps,
        });
      });
    }
  }

  recentSets.sort((a, b) => b.date.getTime() - a.date.getTime() || b.setNumber - a.setNumber);

  const weeklyTarget = 14;
  const remainingSets = Math.max(0, weeklyTarget - weeklySets);
  const weeklyPct = Math.min(100, Math.round((weeklySets / weeklyTarget) * 100));

  const hoursSince =
    lastTrainedMs !== null
      ? Math.max(1, Math.round((effectiveDate.getTime() - lastTrainedMs) / 3600000))
      : 48;

  const baseRecoveryPct = Math.round(status.recoveryPercentage * 100);
  const projectedPct = Math.min(100, Math.round(baseRecoveryPct + (projHours / 48) * 100));

  const readyLabel =
    projectedPct >= 85 ? 'Ready to Train' : projectedPct >= 50 ? 'Recovering' : 'Fatigued';
  const readyColor =
    projectedPct >= 85 ? '#22C55E' : projectedPct >= 50 ? '#F59E0B' : '#EF4444';
  const recoverySummary =
    projectedPct >= 85
      ? `${projectedPct}% Recovered • Ready for max load`
      : projectedPct >= 50
      ? `${projectedPct}% Recovered • Moderate load advised`
      : `${projectedPct}% Recovered • Prioritize active recovery`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-t-[32px] sm:rounded-[32px] bg-[#0a0a0c] border border-white/10 p-5 space-y-4 pb-8">
        {/* Top Sheet Header */}
        <div className="relative flex items-center justify-center pt-1 pb-1">
          <h3 className="text-base font-bold text-white">{meta.label}</h3>
          <button
            onClick={onClose}
            className="absolute right-0 px-4 py-1.5 rounded-full bg-white/[0.1] border border-white/10 text-xs font-bold text-white"
          >
            Done
          </button>
        </div>

        {/* Hero Muscle Card */}
        <div className="rounded-3xl bg-[#1c1c1e] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: meta.tint }}
            >
              <HeroIcon className="w-5 h-5" style={{ color: meta.color }} />
            </div>
            <div>
              <div className="text-lg font-black text-white leading-tight">{meta.label}</div>
              <div className="flex items-center gap-1.5 text-xs font-semibold mt-0.5" style={{ color: readyColor }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: readyColor }} />
                {readyLabel}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              const sp = recommendedSplitForMuscle(status.muscle);
              onClose();
              onLogWorkout(sp);
            }}
            className="px-3.5 py-1.5 rounded-full text-xs font-black text-black shrink-0"
            style={{ backgroundColor: meta.color }}
          >
            + Log
          </button>
        </div>

        {/* Weekly Volume Progress */}
        <div className="rounded-3xl bg-[#1c1c1e] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold text-white">Weekly Volume Progress</span>
            <span className="text-xs font-mono font-bold" style={{ color: meta.color }}>
              {weeklySets} / {weeklyTarget} sets
            </span>
          </div>

          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(4, weeklyPct)}%`, backgroundColor: meta.color }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/45">Hypertrophy Target: 12–16 sets / week</span>
            <span className="font-semibold text-white/85">{remainingSets} sets remaining</span>
          </div>
        </div>

        {/* Anatomy & Function */}
        <div className="rounded-3xl bg-[#1c1c1e] border border-white/[0.08] p-4 space-y-2">
          <div className="text-[15px] font-bold text-white">Anatomy &amp; Function</div>
          <p className="text-[13px] text-white/60 leading-relaxed">{meta.anatomy}</p>
        </div>

        {/* Recovery Window */}
        <div className="rounded-3xl bg-[#1c1c1e] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold text-white">Recovery Window</span>
            <span className="text-xs text-white/50">48 hrs standard</span>
          </div>

          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${projectedPct}%`, backgroundColor: readyColor }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/45">Last trained: {hoursSince}h ago</span>
            <span className="font-bold" style={{ color: readyColor }}>
              {projectedPct}% Capacity
            </span>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/75">Fast-Forward Time Projection:</span>
              <span className="font-mono font-bold" style={{ color: meta.color }}>
                +{projHours} hours
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={72}
              step={1}
              value={projHours}
              onChange={(e) => setProjHours(Number(e.target.value))}
              aria-label="Fast-Forward Time Projection"
              className="w-full h-1.5 rounded-full appearance-none bg-white/15 accent-white cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 text-xs font-bold pt-0.5" style={{ color: readyColor }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{recoverySummary}</span>
          </div>
        </div>

        {/* Recent Sets Completed */}
        <div className="rounded-3xl bg-[#1c1c1e] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold text-white">Recent Sets Completed</span>
            <span className="text-xs text-white/50">{recentSets.length} logged sets</span>
          </div>

          {recentSets.length === 0 ? (
            <div className="text-xs text-white/45 py-2">No sets logged for {meta.label} yet.</div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {recentSets.slice(0, 6).map((rs) => (
                <div key={rs.id} className="py-2.5 flex items-center justify-between gap-2 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{rs.exerciseName}</div>
                    <div className="text-[11px] text-white/45">
                      Set {rs.setNumber} •{' '}
                      {rs.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} at{' '}
                      {rs.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold" style={{ color: meta.color }}>
                      {rs.weight} kg × {rs.reps} reps
                    </div>
                    <div className="text-[11px] font-mono text-white/45">
                      {Math.round(rs.weight * rs.reps)} kg vol
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
