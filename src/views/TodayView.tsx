import React from 'react';
import { motion } from 'framer-motion';
import { Droplets, Dumbbell, Footprints, Flame, Leaf } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { calculateStreakInfo, getEmberMood, getEmberStage, startOfDayKey } from '../engines/emberEngine';
import { EmberAvatar, MOOD_COLORS } from '../components/EmberAvatar';
import { DualWaveLiquid, GlassCard, AnimatedNumber, IOS_SPRING } from '../components/MotionPrimitives';
import { SECTION_COLORS } from '../types/models';

interface Props {
  onOpenEmber: (stage: ReturnType<typeof getEmberStage>, mood: ReturnType<typeof getEmberMood>, streak: number, grace: boolean) => void;
  onOpenAccount: () => void;
  onQuickWorkout: () => void;
  onQuickFood: () => void;
}

export const TodayView: React.FC<Props> = ({
  onOpenEmber,
  onOpenAccount,
  onQuickWorkout,
  onQuickFood,
}) => {
  const {
    profile,
    sessions,
    waterLogs,
    foodLogs,
    effectiveDate,
    effectiveDayKey,
    todayWaterMl,
    todayCalories,
    todaySets,
    todaySteps,
    stepGoal,
    logWater,
    formatWater,
  } = useAppState();

  const calorieTarget = profile?.dailyCalorieTarget ?? 2400;
  const waterTarget = profile?.dailyWaterTargetMl ?? 3000;
  const setsTarget = 16;

  const calRatio = Math.min(1, todayCalories / Math.max(1, calorieTarget));
  const setRatio = Math.min(1, todaySets / setsTarget);
  const watRatio = Math.min(1, todayWaterMl / Math.max(1, waterTarget));
  const energyPct = Math.floor(Math.max(0.04, calRatio * 0.4 + setRatio * 0.35 + watRatio * 0.25) * 100);

  const streakInfo = calculateStreakInfo(sessions, effectiveDate);
  const stage = getEmberStage(streakInfo.streak);
  const mood = getEmberMood({
    todaySets,
    todayWaterMl,
    waterTargetMl: waterTarget,
    hour: effectiveDate.getHours(),
  });
  const moodColor = MOOD_COLORS[mood].core;

  // Timeline events for effectiveToday
  const drinks = waterLogs.filter((w) => startOfDayKey(new Date(w.timestamp)) === effectiveDayKey);
  const timeline = [
    ...sessions
      .filter((s) => s.isCompleted && startOfDayKey(new Date(s.date)) === effectiveDayKey)
      .map((s) => ({
        id: s.id,
        kind: 'workout' as const,
        time: s.completedAt ?? s.date,
        title: s.name,
        detail: `${s.exercises.reduce((a, e) => a + e.sets.filter((st) => st.isCompleted).length, 0)} sets • ${Math.round(
          s.exercises.reduce((a, e) => a + e.sets.filter((st) => st.isCompleted).reduce((sa, st) => sa + st.weightKg * st.reps, 0), 0)
        )} kg volume`,
      })),
    ...foodLogs
      .filter((f) => startOfDayKey(new Date(f.timestamp)) === effectiveDayKey)
      .map((f) => ({
        id: f.id,
        kind: 'food' as const,
        time: f.timestamp,
        title: f.name,
        detail: `${f.calories} kcal • ${Math.round(f.proteinGrams)}g P`,
      })),
    ...(drinks.length ? [{
      id: 'water-summary',
      kind: 'water' as const,
      time: drinks[0].timestamp,
      title: `${formatWater(todayWaterMl)} Hydration Logged`,
      detail: `${drinks.length} drink log${drinks.length === 1 ? '' : 's'} recorded today`,
    }] : []),
  ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

  const dateLabel = effectiveDate
    .toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();

  const stepProgress = Math.min(1, todaySteps / Math.max(1, stepGoal));

  return (
    <div className="space-y-5 pb-40">
      {/* Header */}
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="text-[11px] font-black tracking-[0.18em] text-violet-400">{dateLabel}</div>
          <h1 className="text-3xl font-extrabold tracking-tight">Today&apos;s Pulse</h1>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => onOpenEmber(stage, mood, Math.max(1, streakInfo.streak), streakInfo.isGraceActive)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15"
          >
            <EmberAvatar stage={stage} mood={mood} size={24} />
            <div className="text-left leading-tight">
              <div className="text-[11px] font-black text-white">Ember</div>
              <div className="text-[9px] font-bold" style={{ color: moodColor }}>
                {Math.max(1, streakInfo.streak)}D • {mood}
              </div>
            </div>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={onOpenAccount}
            aria-label="Account & Goals"
            className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-pink-500 flex items-center justify-center text-xs font-black border border-white/25 shadow-md shadow-violet-500/30"
          >
            {(profile?.name?.[0] ?? 'A').toUpperCase()}
          </motion.button>
        </div>
      </div>

      {/* Hero Energy Orb */}
      <div className="relative flex h-[260px] items-center justify-center">
        <div
          className="pointer-events-none absolute h-[260px] w-[260px] rounded-full opacity-65"
          style={{
            background: 'radial-gradient(circle, rgba(143,71,255,0.42) 0%, rgba(255,20,148,0.22) 45%, transparent 72%)',
          }}
        />
        <div className="relative w-[190px] h-[190px] rounded-full border-2 border-white/25 overflow-hidden bg-linear-to-b from-[#1f1f1f] to-[#0a0a0a] shadow-[0_0_28px_rgba(143,71,255,0.16)] flex items-center justify-center">
          <DualWaveLiquid
            percent={energyPct}
            gradientId="energyOrbGrad"
            topColor="#A855F7"
            midColor="#EC4899"
            bottomColor="#7C3AED"
          />
          <div className="relative z-10 text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
            <div className="text-[42px] leading-tight font-black tracking-tight tabular-nums">
              <AnimatedNumber value={energyPct} suffix="%" />
            </div>
            <div className="text-[11px] font-black tracking-[0.22em] text-white/90 uppercase mt-1">Energy</div>
          </div>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={IOS_SPRING}
        className="grid grid-cols-3 gap-3 px-2"
      >
        <div className="glass-card rounded-2xl p-3 space-y-1.5 border border-orange-500/25 shadow-[0_6px_20px_rgba(249,115,22,0.08)]">
          <div className="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-white/65">
            <span className="w-4 h-4 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center">
              <Flame className="w-2.5 h-2.5" />
            </span>
            CALORIES
          </div>
          <div className="text-xl font-black tabular-nums"><AnimatedNumber value={todayCalories} /></div>
          <div className="text-[10px] text-white/45">{calorieTarget} kcal</div>
          <div className="h-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-orange-400 transition-all duration-500 ease-out" style={{ width: `${calRatio * 100}%` }} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-3 space-y-1.5 border border-pink-500/25 shadow-[0_6px_20px_rgba(255,20,148,0.08)]">
          <div className="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-white/65">
            <span className="w-4 h-4 rounded-full bg-pink-500/20 text-pink-400 flex items-center justify-center">
              <Dumbbell className="w-2.5 h-2.5" />
            </span>
            SETS
          </div>
          <div className="text-xl font-black tabular-nums"><AnimatedNumber value={todaySets} /></div>
          <div className="text-[10px] text-white/45">{setsTarget} sets</div>
          <div className="h-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-pink-500 transition-all duration-500 ease-out" style={{ width: `${setRatio * 100}%` }} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-3 space-y-1.5 border border-cyan-400/25 shadow-[0_6px_20px_rgba(0,224,255,0.08)]">
          <div className="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-white/65">
            <span className="w-4 h-4 rounded-full bg-cyan-400/20 text-cyan-400 flex items-center justify-center">
              <Droplets className="w-2.5 h-2.5" />
            </span>
            WATER
          </div>
          <div className="text-xl font-black tabular-nums"><AnimatedNumber value={todayWaterMl} /></div>
          <div className="text-[10px] text-white/45">{waterTarget} ml</div>
          <div className="h-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-cyan-400 transition-all duration-500 ease-out" style={{ width: `${watRatio * 100}%` }} />
          </div>
        </div>
      </motion.div>

      {/* Steps Card */}
      <div className="glass-card rounded-2xl p-4 flex items-center gap-3.5 border border-emerald-500/25 shadow-[0_6px_20px_rgba(34,197,94,0.08)]">
        <div className="relative w-12 h-12 rounded-full border-4 border-white/10 flex items-center justify-center shrink-0">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 48 48">
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#22C55E"
              strokeWidth="4"
              strokeDasharray={`${stepProgress * 125.6} 125.6`}
              strokeLinecap="round"
            />
          </svg>
          <Footprints className="w-5 h-5 text-emerald-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black tabular-nums">{todaySteps.toLocaleString()}</span>
            <span className="text-[11px] text-white/50">/ {stepGoal.toLocaleString()} steps</span>
          </div>
          <div className="text-[11px] text-white/60">
            {(todaySteps * 0.00075).toFixed(1)} km walked •{' '}
            <span className="text-emerald-400 font-semibold">~{Math.round(todaySteps * 0.04)} kcal active</span>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[10px] font-bold text-emerald-400">
          ● Syncing
        </span>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-3 gap-2.5">
        <GlassCard
          accent={SECTION_COLORS.workouts}
          onClick={onQuickWorkout}
          className="rounded-2xl py-2.5 px-2 flex items-center justify-center gap-1.5 text-xs font-bold"
        >
          <span className="w-5 h-5 rounded-full bg-pink-500/20 flex items-center justify-center shrink-0">
            <Dumbbell className="w-3 h-3 text-pink-400" />
          </span>
          + Workout
        </GlassCard>
        <GlassCard
          accent={SECTION_COLORS.hydration}
          onClick={() => void logWater(250)}
          className="rounded-2xl py-2.5 px-2 flex items-center justify-center gap-1.5 text-xs font-bold"
        >
          <span className="w-5 h-5 rounded-full bg-cyan-400/20 flex items-center justify-center shrink-0">
            <Droplets className="w-3 h-3 text-cyan-400" />
          </span>
          + 250ml
        </GlassCard>
        <GlassCard
          accent={SECTION_COLORS.nutrition}
          onClick={onQuickFood}
          className="rounded-2xl py-2.5 px-2 flex items-center justify-center gap-1.5 text-xs font-bold"
        >
          <span className="w-5 h-5 rounded-full bg-lime-400/20 flex items-center justify-center shrink-0">
            <Leaf className="w-3 h-3 text-lime-400" />
          </span>
          + Food
        </GlassCard>
      </div>

      {/* Activity Feed */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Today&apos;s Activity Feed</h2>
          <span className="text-xs text-white/50">
            {timeline.length} {timeline.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        {timeline.length === 0 ? (
          <div className="glass-card rounded-2xl py-6 px-4 flex flex-col items-center justify-center gap-2">
            <div className="w-11 h-11 rounded-full bg-violet-500/20 border border-violet-400/30 flex items-center justify-center">
              <Flame className="w-5 h-5 text-violet-400" />
            </div>
            <p className="text-xs font-semibold text-white/55">Ready for Day 1?</p>
            <p className="max-w-xs text-center text-xs text-white/60">Your timeline is fresh. Log a hydration sip or smash your first set to fill the Energy Orb.</p>
            <button onClick={onQuickWorkout} className="mt-2 rounded-full bg-violet-500 px-4 py-2 text-sm font-bold">Start Your First Set</button>
          </div>
        ) : (
          <div className="space-y-2">
            {timeline.map((ev) => (
              <div key={ev.id} className="glass-card rounded-2xl p-3.5 flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    ev.kind === 'workout'
                      ? 'bg-pink-500/20 text-pink-400'
                      : ev.kind === 'water'
                      ? 'bg-cyan-400/20 text-cyan-400'
                      : 'bg-lime-400/20 text-lime-400'
                  }`}
                >
                  {ev.kind === 'workout' ? (
                    <Flame className="w-4 h-4" />
                  ) : ev.kind === 'water' ? (
                    <Droplets className="w-4 h-4" />
                  ) : (
                    <Leaf className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold truncate">{ev.title}</div>
                  <div className="text-xs text-white/55">{ev.detail}</div>
                </div>
                <div className="text-[11px] text-white/40 tabular-nums">
                  {new Date(ev.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
