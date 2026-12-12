import React, { useState } from 'react';
import { CalendarClock, Download, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import { db } from '../db/database';
import { useAppState } from '../context/AppStateContext';
import { IosSheet } from './MotionPrimitives';

export const AccountModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    profile,
    sessions,
    waterLogs,
    foodLogs,
    supplies,
    ghostRaces,
    reloadAll,
    weightUnit,
    setWeightUnit,
    waterUnit,
    setWaterUnit,
    setHasOnboarded,
    simulatedDayOffset,
    setSimulatedDayOffset,
    showSuccess,
  } = useAppState();

  const [name, setName] = useState(profile?.name ?? 'Athlete');
  const [calories, setCalories] = useState(profile?.dailyCalorieTarget ?? 2400);
  const [waterMl, setWaterMl] = useState(profile?.dailyWaterTargetMl ?? 3000);
  const [protein, setProtein] = useState(profile?.dailyProteinTargetGrams ?? 160);
  const [showLocalNotice, setShowLocalNotice] = useState(false);
  const [showDataInspector, setShowDataInspector] = useState(false);

  const saveGoals = async () => {
    if (!profile) return;
    await db.userProfiles.update(profile.id, {
      name: name.trim() || 'Athlete',
      dailyCalorieTarget: calories,
      dailyWaterTargetMl: waterMl,
      dailyProteinTargetGrams: protein,
    });
    await reloadAll();
    showSuccess('Profile & goals saved');
    onClose();
  };

  const exportJson = async () => {
    const payload = {
      sleepLogs: await db.sleepLogs.toArray(),
      sleepGoalHours: Number(localStorage.getItem('emberfit.sleep.goal') || 8),
      pendingBedtime: localStorage.getItem('emberfit.sleep.pending'),
      exportedAt: new Date().toISOString(),
      dailySteps: Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith('emberfit.steps.')).map(key => [key.slice('emberfit.steps.'.length), Number(localStorage.getItem(key))])),
      preferences: Object.fromEntries(['weightUnit', 'waterUnit', 'emberPersonalityTone', 'hydrationReminderMins'].map(key => [key, localStorage.getItem(key)])),
      userProfiles: await db.userProfiles.toArray(),
      workoutSessions: await db.workoutSessions.toArray(),
      waterLogs: await db.waterLogs.toArray(),
      foodLogs: await db.foodLogs.toArray(),
      supplyItems: await db.supplyItems.toArray(),
      ghostRaces: await db.ghostRaces.toArray(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emberfit-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showSuccess('Exported JSON backup');
  };

  return (
    <IosSheet onClose={onClose}>
      <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Account &amp; Goals</h2>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-bold text-violet-300"
          >
            Done
          </button>
        </div>

        {/* Profile Avatar */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-pink-500 flex items-center justify-center text-2xl font-black shadow-lg shadow-violet-500/30">
            {(name.trim()[0] || 'A').toUpperCase()}
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name"
            className="text-center bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-violet-400"
          />
          <span className="text-[10px] font-black tracking-widest text-violet-400 uppercase">
            PWA • Offline-First IndexedDB
          </span>
        </div>

        {/* Cloud Sync Info */}
        <div className="glass-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-white/60">
            <span>YOUR DATA, ON THIS DEVICE</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[9px] font-black">
              $0 FREE PWA
            </span>
          </div>
          <button
            onClick={() => setShowLocalNotice((v) => !v)}
            className="w-full py-2.5 rounded-xl bg-white text-black font-bold text-xs"
          >
            Local storage & privacy
          </button>
          {showLocalNotice && (
            <div className="p-2.5 rounded-xl bg-violet-500/15 border border-violet-400/30 text-[11px] text-white/85 flex items-start gap-2">
              <Shield className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <span>Your workouts, hydration, meals, and pantry are stored privately on this device. Use Export JSON below anytime.</span>
            </div>
          )}
        </div>

        {/* Daily Targets */}
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <span className="text-[11px] font-black tracking-widest uppercase text-violet-400">Target Goals</span>
          {[
            {
              label: 'Daily Calories',
              val: `${calories} kcal`,
              color: 'text-pink-400',
              dec: () => setCalories((c) => Math.max(1200, c - 100)),
              inc: () => setCalories((c) => c + 100),
            },
            {
              label: 'Daily Water',
              val: `${waterMl} ml`,
              color: 'text-cyan-400',
              dec: () => setWaterMl((w) => Math.max(1000, w - 250)),
              inc: () => setWaterMl((w) => w + 250),
            },
            {
              label: 'Daily Protein',
              val: `${Math.round(protein)} g`,
              color: 'text-lime-400',
              dec: () => setProtein((p) => Math.max(50, p - 10)),
              inc: () => setProtein((p) => p + 10),
            },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between">
              <span className="text-sm font-medium text-white">{row.label}</span>
              <div className="flex items-center gap-2">
                <span className={`text-sm font-bold ${row.color}`}>{row.val}</span>
                <button onClick={row.dec} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button onClick={row.inc} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Units */}
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <span className="text-[11px] font-black tracking-widest uppercase text-violet-400">Units &amp; Tools</span>
          <div className="flex items-center justify-between">
            <span className="text-sm">Weight Unit</span>
            <div className="flex gap-1 bg-white/5 p-1 rounded-xl">
              {(['kg', 'lbs'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setWeightUnit(u)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    weightUnit === u ? 'bg-violet-500 text-white' : 'text-white/60'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Water Unit</span>
            <div className="flex gap-1 bg-white/5 p-1 rounded-xl">
              {(['ml', 'oz'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setWaterUnit(u)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    waterUnit === u ? 'bg-cyan-400 text-black' : 'text-white/60'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={exportJson}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/10 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              onClick={() => {
                setHasOnboarded(false);
                onClose();
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/10 text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay Setup
            </button>
          </div>

          <button
            onClick={() => setSimulatedDayOffset(simulatedDayOffset === 0 ? 1 : 0)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold"
          >
            <CalendarClock className="w-4 h-4" />
            {simulatedDayOffset === 0 ? "Pretend It's Tomorrow (Test Rollover)" : 'Reset to Today (+0d)'}
          </button>

          <button
            onClick={() => setShowDataInspector((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white/80"
          >
            <span>What the App Stores (Local Privacy)</span>
            <span className="text-emerald-400">{showDataInspector ? 'Hide' : 'Inspect'}</span>
          </button>

          {showDataInspector && (
            <div className="rounded-xl bg-black border border-white/10 p-3 space-y-1.5 text-xs text-white/75">
              <div className="flex justify-between"><span>Workout Sessions</span><span className="font-bold">{sessions.length}</span></div>
              <div className="flex justify-between"><span>Water Sips</span><span className="font-bold">{waterLogs.length}</span></div>
              <div className="flex justify-between"><span>Logged Meals</span><span className="font-bold">{foodLogs.length}</span></div>
              <div className="flex justify-between"><span>Pantry Items</span><span className="font-bold">{supplies.length}</span></div>
              <div className="flex justify-between"><span>Ghost Races</span><span className="font-bold">{ghostRaces.length}</span></div>
            </div>
          )}
        </div>

        <button
          onClick={saveGoals}
          className="w-full py-3.5 rounded-2xl bg-violet-500 text-black font-black text-sm shadow-lg shadow-violet-500/30"
        >
          Save Profile Settings
        </button>
      </div>
    </IosSheet>
  );
};
