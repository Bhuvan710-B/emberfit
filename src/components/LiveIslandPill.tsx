import React, { useEffect, useState } from 'react';
import { Droplets, Flame, X } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';

export const LiveIslandPill: React.FC<{ onOpenWorkouts: () => void }> = ({ onOpenWorkouts }) => {
  const { liveIsland, setLiveIsland, logWater, formatWater, todayWaterMl } = useAppState();
  const [remainingSec, setRemainingSec] = useState(0);

  useEffect(() => {
    if (liveIsland.mode !== 'workout' || !liveIsland.isResting || !liveIsland.restEndTimeMs) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const sec = Math.max(0, Math.ceil((liveIsland.restEndTimeMs! - Date.now()) / 1000));
      setRemainingSec(sec);
      if (sec === 0) {
        setLiveIsland((prev) => ({ ...prev, isResting: false, restEndTimeMs: undefined }));
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [liveIsland.isResting, liveIsland.mode, liveIsland.restEndTimeMs, setLiveIsland]);

  if (liveIsland.mode === 'none') return null;

  const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  if (liveIsland.mode === 'workout') {
    return (
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-40">
        <button
          onClick={onOpenWorkouts}
          className="flex items-center gap-3 px-4 py-2 rounded-full bg-black/95 border border-pink-500/45 shadow-[0_6px_24px_rgba(255,20,148,0.28)] text-xs font-bold"
        >
          <Flame className={`w-4 h-4 ${liveIsland.isResting ? 'text-pink-400/60' : 'text-pink-500 animate-pulse'}`} />
          <span className="text-white max-w-[140px] truncate">{liveIsland.exerciseName || 'Live Workout'}</span>
          <span className="font-mono text-pink-400 tabular-nums">
            {liveIsland.isResting ? fmt(remainingSec) : `Set ${liveIsland.currentSet ?? 1}`}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-40">
      <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-black/95 border border-cyan-400/45 shadow-[0_6px_24px_rgba(0,224,255,0.24)] text-xs font-bold">
        <Droplets className="w-4 h-4 text-cyan-400" />
        <span className="text-white tabular-nums">{formatWater(todayWaterMl)}</span>
        <button
          onClick={() => logWater(250)}
          className="px-2 py-0.5 rounded-full bg-cyan-400 text-black font-black text-[11px]"
        >
          +250 ml
        </button>
        <button
          onClick={() => setLiveIsland({ mode: 'none' })}
          aria-label="Dismiss reminder"
          className="text-white/50 hover:text-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
