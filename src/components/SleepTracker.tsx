import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';
import { db } from '../db/database';
import './sleep-tracker.css';

import type { SleepLog } from '../types/models';
const pendingKey = 'emberfit.sleep.pending';
const goalKey = 'emberfit.sleep.goal';
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const inputTime = (time: number) => { const d = new Date(time); return `${dayKey(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; };
const duration = (ms: number) => { const minutes = Math.round(ms / 60000); return `${Math.floor(minutes/60)}h ${minutes%60}m`; };
function storedNumber(key: string, fallback: number) { try { const n = Number(localStorage.getItem(key)); return Number.isFinite(n) && n > 0 ? n : fallback; } catch { return fallback; } }

export function SleepTracker() {
  const [logs, setLogs] = useState<SleepLog[]>([]);
  const [pending, setPending] = useState(() => storedNumber(pendingKey, 0));
  const [goal, setGoal] = useState(() => Math.min(12, Math.max(4, storedNumber(goalKey, 8))));
  const [range, setRange] = useState<7|30>(7);
  const [selected, setSelected] = useState('');
  const [editor, setEditor] = useState<{ id?: string; waking: boolean; start: string; end: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const refresh = async () => setLogs(await db.sleepLogs.toArray());
  useEffect(() => { void refresh().catch(() => setError('Could not load sleep history. Please reopen the app.')); const tick = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(tick); }, []);
  const days = Array.from({length: range}, (_, i) => { const date = new Date(now); date.setHours(12,0,0,0); date.setDate(date.getDate()-range+1+i); const key = dayKey(date); return {key, date, log: logs.find(log => log.wakeDate === key)}; });
  const active = days.find(day => day.key === selected) ?? days[days.length-1];
  const recorded = days.flatMap(day => day.log ? [day.log] : []);
  const average = recorded.length ? recorded.reduce((sum, log) => sum + log.end-log.start,0)/recorded.length : 0;
  const maxHours = Math.max(goal, ...recorded.map(log => (log.end-log.start)/3600000));
  const openManual = (log?: SleepLog) => { setError(''); setEditor({ id: log?.id, waking: false, start: inputTime(log?.start ?? Date.now()-8*3600000), end: inputTime(log?.end ?? Date.now()) }); };
  const save = async () => {
    if (!editor || busy) return;
    const start = new Date(editor.start).getTime(), end = new Date(editor.end).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > Date.now() || end-start > 24*3600000) { setError('Choose a wake time after bedtime, no later than now, and a duration of 24 hours or less.'); return; }
    setBusy(true); setError('');
    try {
      const wakeDate = dayKey(new Date(end));
      await db.transaction('rw', db.sleepLogs, async () => {
        const existing = await db.sleepLogs.toArray();
        if (existing.some(log => log.id !== editor.id && (log.wakeDate === wakeDate || (start < log.end && end > log.start)))) throw new Error('A sleep entry already covers this date or time. Select its day in history and edit it.');
        await db.sleepLogs.put({id: editor.id ?? crypto.randomUUID(), start, end, wakeDate});
      });
      if (editor.waking) { localStorage.removeItem(pendingKey); setPending(0); }
      await refresh(); setSelected(wakeDate); setEditor(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Your entry is still here; please retry.'); }
    finally { setBusy(false); }
  };
  return <section className="sleep-card" aria-label="Sleep tracker">
    <div className="sleep-heading"><div><p><Moon size={15}/> REST & RECOVER</p><h2>Your sleep rhythm</h2></div><label>Goal<select aria-label="Sleep goal" value={goal} onChange={e => { try { const value = Number(e.target.value); localStorage.setItem(goalKey, String(value)); setGoal(value); } catch { setError('Could not save your goal.'); } }}>{Array.from({length:17},(_,i)=>4+i*.5).map(value=><option key={value} value={value}>{value} hours</option>)}</select></label></div>
    <div className="sleep-current"><strong>{pending ? duration(Math.max(0,now-pending)) : active.log ? duration(active.log.end-active.log.start) : 'Time to recharge'}</strong><span>{pending ? 'Since bedtime · review your times when you wake' : 'Logged time in bed · saved under your wake-up date'}</span></div>
    <div className="sleep-actions"><button className="sleep-primary" disabled={busy} onClick={() => { setError(''); if (pending) setEditor({waking:true,start:inputTime(pending),end:inputTime(Date.now())}); else { try { const start = Date.now(); localStorage.setItem(pendingKey,String(start)); setPending(start); setNow(start); } catch { setError('Could not save bedtime. Please try again.'); } } }}>{pending ? 'I’m up' : 'Going to bed'}</button><button onClick={()=>openManual()}>Log sleep manually</button></div>
    {pending > 0 && <button className="sleep-text" onClick={()=>{ if(window.confirm('Discard this bedtime? Saved sleep history will stay.')) { try { localStorage.removeItem(pendingKey); setPending(0); } catch { setError('Could not discard bedtime.'); } } }}>Discard bedtime</button>}
    {editor && <form className="sleep-editor" onSubmit={e=>{e.preventDefault(); void save();}}><h3>{editor.id ? 'Edit sleep' : 'Review your sleep'}</h3><label>Bedtime<input required type="datetime-local" value={editor.start} onChange={e=>setEditor({...editor,start:e.target.value})}/></label><label>Wake time<input required type="datetime-local" value={editor.end} onChange={e=>setEditor({...editor,end:e.target.value})}/></label><p className="sleep-note">{new Date(editor.end).getTime() > new Date(editor.start).getTime() ? duration(new Date(editor.end).getTime()-new Date(editor.start).getTime()) : 'Check your times'} · logged time in bed</p><div className="sleep-actions"><button className="sleep-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save sleep'}</button><button type="button" disabled={busy} onClick={()=>{setEditor(null);setError('');}}>Cancel</button></div></form>}
    {error && <p role="alert" className="sleep-error">{error}</p>}
    <div className="sleep-history-heading"><div><strong>{recorded.length ? duration(average) : '—'}</strong><span> average · {recorded.length} logged {recorded.length === 1 ? 'night' : 'nights'}</span></div><div>{([7,30] as const).map(value=><button key={value} aria-pressed={range===value} onClick={()=>{setRange(value);setSelected('');}}>{value}D</button>)}</div></div>
    <div className="sleep-chart" style={{gridTemplateColumns:`repeat(${range},minmax(0,1fr))`}}>{days.map(day=><button key={day.key} aria-label={`${day.key}: ${day.log ? duration(day.log.end-day.log.start) : 'No entry'}`} aria-pressed={active.key===day.key} onClick={()=>setSelected(day.key)}><span className="sleep-track"><i style={{height:day.log ? `${(day.log.end-day.log.start)/3600000/maxHours*100}%` : '3px',opacity:day.log ? 1 : .2}}/></span><small>{range===7 ? day.date.toLocaleDateString(undefined,{weekday:'narrow'}) : '·'}</small></button>)}</div>
    <div className="sleep-detail"><span>{active.date.toLocaleDateString(undefined,{month:'short',day:'numeric'})} · {active.log ? duration(active.log.end-active.log.start) : 'No entry'}</span>{active.log && <button onClick={()=>openManual(active.log)}>Edit</button>}</div>
    {active.log && <p className="sleep-note">{new Date(active.log.start).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} → {new Date(active.log.end).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} · {active.log.end-active.log.start >= goal*3600000 ? 'Goal reached' : `${duration(goal*3600000-(active.log.end-active.log.start))} below your goal`}</p>}
    <p className="sleep-note">{recorded.filter(log=>log.end-log.start>=goal*3600000).length} goal nights · Missing nights don’t affect your average. Bedtime stays saved when you close the app. Sleep is logged by you, not detected automatically.</p>
  </section>;
}
