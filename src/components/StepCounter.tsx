import { useEffect, useRef, useState } from 'react';
import { StepHistory } from './StepHistory';
import { Footprints } from 'lucide-react';

const dayKey = () => new Date().toLocaleDateString('en-CA');
const storageKey = (day: string) => `emberfit.steps.${day}`;
const readSteps = (day: string) => {
  try {
    const value = Number(localStorage.getItem(storageKey(day)));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch { return 0; }
};

export function StepCounter() {
  const [day, setDay] = useState(dayKey);
  const [steps, setSteps] = useState(() => readSteps(dayKey()));
  const [tracking, setTracking] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const currentDay = useRef(day);
  const count = useRef(steps);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  function refreshDay() {
    const next = dayKey();
    if (next !== currentDay.current) {
      currentDay.current = next;
      count.current = readSteps(next);
      setDay(next);
      setSteps(count.current);
      setEditing(false);
    }
  }

  function save(value: number) {
    refreshDay();
    count.current = value;
    setSteps(value);
    try { localStorage.setItem(storageKey(currentDay.current), String(value)); }
    catch { setMessage('Storage is unavailable. This count may be lost when you close the app.'); }
  }

  useEffect(() => {
    const timer = window.setInterval(refreshDay, 1000);
    const onVisibility = () => {
      refreshDay();
      if (document.hidden) {
        setTracking(false);
        setMessage('Walking paused. Tap Start walking to resume.');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!tracking) return;
    let baseline: number | undefined;
    let armed = true;
    let lastStep = -Infinity;
    let lastSample = performance.now();
    let received = false;
    const onMotion = (event: DeviceMotionEvent) => {
      if (document.hidden) return;
      const a = event.accelerationIncludingGravity;
      if (!a || ![a.x, a.y, a.z].every(v => typeof v === 'number' && Number.isFinite(v))) return;
      received = true;
      const now = performance.now();
      const magnitude = Math.hypot(a.x!, a.y!, a.z!);
      if (baseline === undefined || now - lastSample > 1500) {
        baseline = magnitude;
        armed = true;
        lastSample = now;
        return;
      }
      const alpha = 1 - Math.exp(-(now - lastSample) / 500);
      lastSample = now;
      baseline += alpha * (magnitude - baseline);
      const pulse = magnitude - baseline;
      if (pulse < 0.3) armed = true;
      if (armed && pulse > 1.2 && now - lastStep >= 300) {
        armed = false;
        lastStep = now;
        refreshDay();
        save(count.current + 1);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    const timer = window.setInterval(() => {
      if (!received || performance.now() - lastSample > 5000) {
        setTracking(false);
        setMessage('No motion data available. You can enter your steps below.');
      }
    }, 6000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('devicemotion', onMotion);
    };
  }, [tracking]);

  async function start() {
    if (!window.isSecureContext || typeof DeviceMotionEvent === 'undefined') {
      setMessage('Motion tracking is unavailable in this browser. Enter your steps below.');
      return;
    }
    setPending(true);
    try {
      const Motion = DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };
      if (Motion.requestPermission && await Motion.requestPermission() !== 'granted') {
        setMessage('Motion permission was declined. You can still enter steps manually.');
        return;
      }
      if (!alive.current || document.hidden) return;
      refreshDay();
      setMessage('');
      setTracking(true);
    } catch {
      if (alive.current) setMessage('Motion access is unavailable. Enter your steps manually.');
    } finally { if (alive.current) setPending(false); }
  }

  return <><section aria-label="Daily steps" className="glass-card rounded-2xl p-4 space-y-3 border border-emerald-500/25">
    <div className="flex items-center gap-3">
      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="none" stroke="#ffffff18" strokeWidth="4" />
          <circle cx="24" cy="24" r="20" fill="none" stroke="#22C55E" strokeWidth="4" strokeDasharray={`${Math.min(1, steps / 10000) * 125.6} 125.6`} strokeLinecap="round" />
        </svg>
        <Footprints className="w-5 h-5 text-emerald-400" />
      </div>
      <div className="min-w-0 flex-1">
        <div><strong className="text-xl tabular-nums">{steps.toLocaleString()}</strong> <span className="text-[11px] text-white/50">/ 10,000 steps</span></div>
        <div className="text-[11px] text-white/60">~{(steps * 0.00075).toFixed(1)} km • ~{Math.round(steps * 0.04)} kcal active</div>
      </div>
      <span className="text-[10px] text-emerald-400 font-bold">{tracking ? '● Walking' : 'Today'}</span>
    </div>
    <div className="flex gap-2">
      <button disabled={pending} onClick={() => tracking ? setTracking(false) : void start()} className="rounded-full bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 disabled:opacity-50">{pending ? 'Connecting…' : tracking ? 'Pause walking' : 'Start walking'}</button>
      <button onClick={() => { refreshDay(); setDraft(String(count.current)); setEditing(!editing); setTracking(false); }} className="rounded-full bg-white/10 px-4 py-2 text-xs font-bold">Edit steps</button>
    </div>
    {editing && <form onSubmit={event => {
      event.preventDefault();
      refreshDay();
      const value = Number(draft);
      if (!draft.trim() || !Number.isSafeInteger(value) || value < 0 || value > 200000) return;
      save(value);
      setEditing(false);
    }} className="flex items-end gap-2">
      <label className="text-xs flex-1 min-w-0">Today's total steps<input aria-label="Today's total steps" type="number" inputMode="numeric" min="0" max="200000" step="1" required value={draft} onChange={e => setDraft(e.target.value)} className="mt-1 w-full rounded-lg bg-white/10 p-2" /></label>
      <button className="rounded-lg bg-emerald-500/20 p-2 text-sm">Save</button>
      <button type="button" onClick={() => setEditing(false)} className="p-2 text-sm">Cancel</button>
    </form>}
    <p className="text-[10px] text-white/50">Walking mode estimates steps while this screen stays open and unlocked. No Apple Health sync. Distance and calories are estimates.</p>
    {message && <p role="status" className="text-xs text-emerald-200">{message}</p>}
  </section><StepHistory today={day} steps={steps} /></>;
}
