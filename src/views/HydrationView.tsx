import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Brain, Coffee, Droplet, Droplets, Dumbbell, Flame, Sparkles, X } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { startOfDayKey } from '../engines/emberEngine';
import { DualWaveLiquid } from '../components/MotionPrimitives';

const BottleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 3h6" />
    <path d="M10 3v3l-2.5 2.5A2 2 0 0 0 7 9.9V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9.9a2 2 0 0 0-.5-1.4L14 6V3" />
    <path d="M7 13h10" />
  </svg>
);

export const HydrationView: React.FC = () => {
  const {
    profile,
    waterLogs,
    effectiveDate,
    effectiveDayKey,
    todayWaterMl,
    logWater,
    deleteWaterLog,
    formatWater,
    setLiveIsland,
    showSuccess,
  } = useAppState();

  const [intervalMins, setIntervalMins] = useState<number>(
    () => parseInt(localStorage.getItem('hydrationReminderMins') || '0', 10)
  );
  const [selectedOrgan, setSelectedOrgan] = useState<'Brain & Focus' | 'Muscles & Power' | 'Kidneys'>('Brain & Focus');
  const [tiltDeg, setTiltDeg] = useState(0);

  const target = profile?.dailyWaterTargetMl ?? 2750;
  const pct = Math.min(100, Math.round((todayWaterMl / Math.max(1, target)) * 100));
  const hour = effectiveDate.getHours();
  const expectedRatio = Math.min(1, Math.max(0.1, (hour - 7) / 14));
  const behindPace = todayWaterMl / Math.max(1, target) < expectedRatio - 0.15;
  const windows = [
    { label: '7A–11A', ml: 750, active: hour >= 7 && hour < 11 },
    { label: '11A–3P', ml: 1000, active: hour >= 11 && hour < 15 },
    { label: '3P–7P', ml: 750, active: hour >= 15 && hour < 19 },
    { label: '7P–10P', ml: 500, active: hour >= 19 || hour < 7 },
  ];
  const todayEntries = waterLogs.filter((w) => startOfDayKey(new Date(w.timestamp)) === effectiveDayKey);

  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number') {
        const clamped = Math.max(-12, Math.min(12, e.gamma * 0.35));
        setTiltDeg(clamped);
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  const selectInterval = (mins: number) => {
    setIntervalMins(mins);
    localStorage.setItem('hydrationReminderMins', String(mins));
    if (mins > 0) {
      showSuccess(`In-app reminder set: Every ${mins}m`);
    } else {
      setLiveIsland((prev) => (prev.mode === 'hydration' ? { mode: 'none' } : prev));
      showSuccess('Hydration reminders paused');
    }
  };

  const scanStatus =
    pct >= 100
      ? { label: 'Optimal', dot: 'bg-emerald-400' }
      : pct >= 50
      ? { label: 'Hydrating', dot: 'bg-[#00D4FF]' }
      : { label: 'Hydrate', dot: 'bg-[#F97316]' };

  return (
    <div className="space-y-4 pb-40">
      {/* Header matching native Hydration Engine */}
      <div className="pt-1">
        <h1 className="text-[31px] font-black tracking-tight text-white leading-tight">
          Hydration Engine
        </h1>
      </div>

      {/* PURE FLUID Hero Card */}
      <div className="relative rounded-[28px] border border-cyan-400/25 bg-[#0c0c0e] overflow-hidden shadow-[0_0_48px_rgba(0,212,255,0.14)] min-h-[290px] flex flex-col justify-between p-5">
        {/* Subtle top-to-bottom cyan aura */}
        <div className="pointer-events-none absolute -inset-x-8 -bottom-12 h-40 bg-cyan-500/10 blur-2xl" />

        {/* Liquid wave along bottom edge (rises with pct) */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            transform: `rotate(${tiltDeg}deg) scale(1.06)`,
            transition: 'transform 220ms ease-out',
          }}
        >
          <DualWaveLiquid
            percent={Math.max(6, pct)}
            gradientId="hydrationVesselGrad"
            topColor="#38BDF8"
            midColor="#00D4FF"
            bottomColor="#0284C7"
          />
        </div>

        {/* Top row */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Droplet className="w-3.5 h-3.5 text-[#00D4FF] fill-[#00D4FF]" />
            <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-white/90">
              PURE FLUID
            </span>
          </div>
          <span className="text-xs font-bold text-white/85 tabular-nums">{pct}%</span>
        </div>

        {/* Center metric */}
        <div className="relative z-10 text-center my-auto py-8">
          <div className="text-[48px] font-black tracking-tight text-white tabular-nums leading-none drop-shadow">
            {todayWaterMl.toLocaleString()}
          </div>
          <div className="text-xs font-medium text-white/60 mt-2">
            of {target.toLocaleString()} ml goal
          </div>
        </div>

        {/* Bottom tilt hint pill */}
        <div className="relative z-10 flex justify-center pb-1">
          <span className="px-3.5 py-1 rounded-full bg-white/[0.08] border border-white/[0.06] text-[10px] font-medium text-white/55 backdrop-blur-sm">
            Tilt iPhone to shift water surface
          </span>
        </div>
      </div>

      {/* 3 Quick Sip Buttons */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { amt: 250, Icon: Coffee },
          { amt: 500, Icon: BottleIcon },
          { amt: 750, Icon: Dumbbell },
        ].map(({ amt, Icon }) => (
          <motion.button
            key={amt}
            whileTap={{ scale: 0.94 }}
            onClick={() => void logWater(amt)}
            className="py-3 rounded-2xl bg-[#111114] border border-white/10 flex flex-col items-center justify-center gap-1.5 hover:border-cyan-400/35 transition"
          >
            <Icon className="w-4 h-4 text-[#00D4FF]" />
            <span className="text-xs font-bold text-white tabular-nums">+{amt} ml</span>
          </motion.button>
        ))}
      </div>

      {/* FULL BODY HYDRATION SCAN */}
      <div className="rounded-[28px] border border-white/10 bg-[#0c0c0e] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-bold tracking-[0.12em] uppercase text-[#00D4FF]">
            FULL BODY HYDRATION SCAN
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/10 text-[11px] font-semibold text-white/90">
            <span className={`w-2 h-2 rounded-full ${scanStatus.dot}`} />
            {scanStatus.label}
          </span>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="text-[26px] font-black text-white tabular-nums leading-none">{pct}%</span>
          <span className="text-[11px] font-bold tracking-[0.1em] uppercase text-white/45">
            SATURATED
          </span>
        </div>

        {/* Inner Body Diagram Panel */}
        <div className="relative rounded-2xl bg-[#090d16] border border-white/[0.06] h-52 overflow-hidden flex items-center justify-center">
          {/* Subtle grid/glow */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-cyan-500/[0.04] via-transparent to-cyan-500/[0.06]" />

          {/* Minimal wireframe human silhouette SVG */}
          <svg viewBox="0 0 180 220" className="h-44 w-auto relative z-10">
            <defs>
              <linearGradient id="bodyFillGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset={`${pct}%`} stopColor="rgba(0, 212, 255, 0.28)" />
                <stop offset={`${pct}%`} stopColor="rgba(15, 23, 42, 0.35)" />
              </linearGradient>
            </defs>
            {/* Head */}
            <circle
              cx="90"
              cy="32"
              r="18"
              fill="url(#bodyFillGrad)"
              stroke="#245B7A"
              strokeWidth="1.5"
            />
            {/* Neck + Shoulders + Torso + Arms */}
            <path
              d="M82 50 L82 58 L46 72 L36 126 L50 128 L58 88 L64 88 L62 152 L70 210 L84 210 L88 158 L92 158 L96 210 L110 210 L118 152 L116 88 L122 88 L130 128 L144 126 L134 72 L98 58 L98 50 Z"
              fill="url(#bodyFillGrad)"
              stroke="#245B7A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>

          {/* Organ callout pills */}
          <button
            type="button"
            onClick={() => setSelectedOrgan('Brain & Focus')}
            className={`absolute right-4 top-14 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold backdrop-blur-md transition ${
              selectedOrgan === 'Brain & Focus'
                ? 'bg-[#111827]/95 border-cyan-400/50 text-white'
                : 'bg-[#111827]/80 border-white/15 text-white/75'
            }`}
          >
            <Brain className="w-3 h-3 text-white/80" />
            Brain & Focus
          </button>

          <button
            type="button"
            onClick={() => setSelectedOrgan('Muscles & Power')}
            className={`absolute left-4 bottom-12 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold backdrop-blur-md transition ${
              selectedOrgan === 'Muscles & Power'
                ? 'bg-[#111827]/95 border-cyan-400/50 text-white'
                : 'bg-[#111827]/80 border-white/15 text-white/75'
            }`}
          >
            <Flame className="w-3 h-3 text-cyan-400" />
            Muscles & Power
          </button>

          <button
            type="button"
            onClick={() => setSelectedOrgan('Kidneys')}
            className={`absolute right-5 bottom-4 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold backdrop-blur-md transition ${
              selectedOrgan === 'Kidneys'
                ? 'bg-[#111827]/95 border-cyan-400/50 text-white'
                : 'bg-[#111827]/80 border-white/15 text-white/75'
            }`}
          >
            <Droplets className="w-3 h-3 text-cyan-400" />
            Kidneys
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-white/55 px-1">
          <span>Active Focus: <strong className="text-white/85">{selectedOrgan}</strong></span>
          <span className="tabular-nums font-semibold text-cyan-300">{pct}% saturated</span>
        </div>
      </div>

      {/* Reminders */}
      <div className="rounded-3xl border border-white/10 bg-[#0c0c0e] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] uppercase text-[#00D4FF]">
            <Bell className="w-3.5 h-3.5" /> In-app Reminders
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-white/[0.08] text-[10px] font-mono font-bold text-cyan-300">
            {intervalMins === 0 ? 'Off' : `Every ${intervalMins}m`}
          </span>
        </div>
        <p className="text-xs text-white/50">Reminders appear while EmberFit is open. No locked-screen alerts.</p>
        <div className="grid grid-cols-5 gap-1.5">
          {[
            { label: 'Off', mins: 0 },
            { label: '30m', mins: 30 },
            { label: '1hr', mins: 60 },
            { label: '90m', mins: 90 },
            { label: '2hr', mins: 120 },
          ].map((opt) => (
            <button
              key={opt.mins}
              onClick={() => selectInterval(opt.mins)}
              className={`py-2 rounded-full text-xs font-bold transition ${
                intervalMins === opt.mins ? 'bg-[#00D4FF] text-black font-black' : 'bg-white/[0.08] text-white/80'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <section className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-black tracking-wider">CHRONOLOGICAL PACING</h2>
          <span className={behindPace ? 'text-xs text-orange-400' : 'text-xs text-lime-400'}>
            {behindPace ? 'Needs Catchup' : 'Optimal Pace'}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {windows.map((period) => (
            <div key={period.label} className={`rounded-xl py-2 ${period.active ? 'bg-cyan-400/15 text-cyan-300' : 'bg-white/5 text-white/60'}`}>
              <div className="text-[10px]">{period.label}</div>
              <strong className="text-xs">{period.ml}ml</strong>
            </div>
          ))}
        </div>
      </section>

      {/* Today's Sips */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold tracking-widest uppercase text-white/55">
            Today&apos;s Sips ({todayEntries.length})
          </span>
          <span className="text-[11px] text-white/40 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#00D4FF]" /> {effectiveDate.toLocaleDateString()}
          </span>
        </div>

        {todayEntries.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0c0c0e] p-4 text-center text-xs text-white/50">
            No sips logged yet today.
          </div>
        ) : (
          <div className="space-y-1.5">
            {todayEntries.map((log) => (
              <div key={log.id} className="rounded-2xl border border-white/10 bg-[#0c0c0e] px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Droplets className="w-4 h-4 text-[#00D4FF]" />
                  <span className="text-sm font-bold text-white">{formatWater(log.amountMl)}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-white/45">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <button
                    onClick={() => void deleteWaterLog(log)}
                    aria-label="Remove sip"
                    className="p-1.5 rounded-full bg-white/10 text-white/65 hover:text-rose-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
