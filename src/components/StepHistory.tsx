import { useState } from 'react';
import { ChevronLeft, ChevronRight, Footprints, TrendingUp } from 'lucide-react';
import './step-history.css';

const keyFor = (date: Date) => date.toLocaleDateString('en-CA');
export function StepHistory({ today, steps }: { today: string; steps: number }) {
  const [range, setRange] = useState<7 | 30>(7);
  const [selected, setSelected] = useState<string | null>(null);
  const days = Array.from({ length: range }, (_, i) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - range + 1 + i);
    const key = keyFor(date);
    let stored: string | null = null;
    try { stored = localStorage.getItem(`emberfit.steps.${key}`); } catch { /* Unavailable storage: show only today's live count. */ }
    const value = key === today ? steps : Number(stored);
    return { key, date, value: Number.isSafeInteger(value) && value >= 0 ? value : 0, logged: stored !== null || (key === today && steps > 0) };
  });
  const total = days.reduce((sum, day) => sum + day.value, 0);
  const max = Math.max(10000, ...days.map(day => day.value));
  const active = days.find(day => day.key === selected) ?? days[days.length - 1];
  const activeIndex = days.indexOf(active);
  const goalDays = days.filter(day => day.value >= 10000).length;
  return <section className="step-history" aria-label="Step history">
    <div className="step-history-heading">
      <div><p className="step-eyebrow"><Footprints size={12} /> YOUR MOMENTUM</p><h2>Every step adds up.</h2></div>
      <div className="step-range" aria-label="History period">{([7, 30] as const).map(value => <button key={value} aria-pressed={range === value} onClick={() => { setRange(value); setSelected(null); }}>{value}D</button>)}</div>
    </div>
    <div className="step-history-summary"><div><strong>{total.toLocaleString()}</strong><span>steps · last {range} days · goal 10k/day</span></div><span className="step-average"><TrendingUp size={13} /> {Math.round(total / range).toLocaleString()} avg/day</span></div>
    <div className="step-chart" style={{ gridTemplateColumns: `repeat(${range}, minmax(0, 1fr))` }}>
      <div className="step-goal-line" style={{ bottom: `${22 + (10000 / max) * 102}px` }} aria-hidden="true" />
      {days.map(day => <button key={day.key} className={`step-column ${day.key === active.key ? 'selected' : ''}`} aria-pressed={day.key === active.key} aria-label={`${day.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${day.value.toLocaleString()} steps${day.logged ? '' : ', no entry'}`} onClick={() => setSelected(day.key)}>
        <div className="step-bar-track"><span className="step-bar" style={{ height: `${day.value / max * 100}%`, minHeight: day.value ? 5 : 3 }} /></div>
        <span className="step-day">{range === 7 ? day.date.toLocaleDateString(undefined, { weekday: 'narrow' }) : (day.date.getDate() === 1 || day === days[0] || day === days[days.length - 1] ? day.date.getDate() : '·')}</span>
      </button>)}
    </div>
    <div className="step-selection"><button aria-label="Previous day" disabled={activeIndex === 0} onClick={() => setSelected(days[activeIndex - 1].key)}><ChevronLeft size={14}/></button><span>{active.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><strong aria-live="polite">{active.logged ? `${active.value.toLocaleString()} steps` : 'No steps recorded'}</strong><button aria-label="Next day" disabled={activeIndex === days.length - 1} onClick={() => setSelected(days[activeIndex + 1].key)}><ChevronRight size={14}/></button></div>
    <div className="step-stats"><div><strong>{goalDays}<small>/{range}</small></strong><span>goal days</span></div><div><strong>~{(total * .00075).toFixed(1)}</strong><span>km walked</span></div><div><strong>~{Math.round(total * .04).toLocaleString()}</strong><span>kcal active</span></div></div>
    {!total && <p className="step-empty">Your first walk starts the story. Log steps above to see your progress here.</p>}
  </section>;
}
