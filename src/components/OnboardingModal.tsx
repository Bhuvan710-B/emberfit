import React, { useState } from 'react';
import { Bell, ChevronLeft, Dumbbell, Flame, Heart, Mic, Minus, Plus, Shield, Sparkles, Zap } from 'lucide-react';
import { EmberAvatar } from './EmberAvatar';
import { PERSONALITY_TONES, type PersonalityTone } from '../types/models';
import { db } from '../db/database';
import { useAppState } from '../context/AppStateContext';

type GoalId = 'Build Muscle' | 'Lose Fat' | 'Recomp & Tone' | 'Strength & Performance' | 'General Health';
type ActivityId = 'Sedentary' | 'Lightly Active' | 'Moderately Active' | 'Very Active';
type SplitId = 'Push / Pull / Legs' | 'Upper / Lower' | 'Full Body' | 'Custom / Flexible';
type EquipmentId = 'Full Gym' | 'Dumbbells / Home' | 'Bodyweight';

const GOALS: { id: GoalId; sub: string }[] = [
  { id: 'Build Muscle', sub: 'Lean surplus + high protein for growth' },
  { id: 'Lose Fat', sub: 'Sustainable deficit + muscle retention' },
  { id: 'Recomp & Tone', sub: 'Maintenance calories + body recomposition' },
  { id: 'Strength & Performance', sub: 'Fuel heavy lifts & peak recovery' },
  { id: 'General Health', sub: 'Balanced daily movement & hydration' },
];

const ACTIVITIES: { id: ActivityId; sub: string; mult: number }[] = [
  { id: 'Sedentary', sub: 'Desk job, minimal daily movement', mult: 1.2 },
  { id: 'Lightly Active', sub: 'Light walking or 1–2 workouts/wk', mult: 1.375 },
  { id: 'Moderately Active', sub: 'Active lifestyle, 3–5 workouts/wk', mult: 1.55 },
  { id: 'Very Active', sub: 'Hard training 6–7x/week', mult: 1.725 },
];

export const OnboardingModal: React.FC = () => {
  const { profile, reloadAll, setHasOnboarded, setPersonalityTone, setWeightUnit, setWaterUnit, showSuccess } =
    useAppState();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name && profile.name !== 'Athlete' ? profile.name : '');
  const [tone, setTone] = useState<PersonalityTone>('Encouraging');
  const [goal, setGoal] = useState<GoalId>('Build Muscle');
  const [unitSys, setUnitSys] = useState<'metric' | 'imperial'>('metric');
  const [sex, setSex] = useState<'male' | 'female'>(profile?.biologicalSex ?? 'male');
  const [age, setAge] = useState(profile?.age ?? 26);
  const [heightCm, setHeightCm] = useState(profile?.heightCm ?? 178);
  const [weightKg, setWeightKg] = useState(profile?.weightKg ?? 75);
  const [activity, setActivity] = useState<ActivityId>('Moderately Active');
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [split, setSplit] = useState<SplitId>('Upper / Lower');
  const [equipment, setEquipment] = useState<EquipmentId>('Full Gym');

  const [calories, setCalories] = useState(2400);
  const [protein, setProtein] = useState(160);
  const [carbs, setCarbs] = useState(250);
  const [fat, setFat] = useState(70);
  const [waterMl, setWaterMl] = useState(3000);
  const [notifOptIn, setNotifOptIn] = useState(true);

  const totalSteps = 6;

  const recalculate = () => {
    const sexOffset = sex === 'female' ? -161 : 5;
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
    const mult = ACTIVITIES.find((a) => a.id === activity)?.mult ?? 1.55;
    const tdee = bmr * mult;

    const goalOffset = goal === 'Build Muscle' ? 250 : goal === 'Lose Fat' ? -450 : goal === 'Strength & Performance' ? 200 : 0;
    const pPerKg = goal === 'General Health' ? 1.6 : goal === 'Lose Fat' || goal === 'Strength & Performance' ? 2.1 : 2.0;
    const fPerKg = goal === 'Lose Fat' ? 0.75 : 0.85;

    const cal = Math.max(1300, Math.round((tdee + goalOffset) / 50) * 50);
    const p = Math.round((weightKg * pPerKg) / 5) * 5;
    const f = Math.round((weightKg * fPerKg) / 5) * 5;
    const c = Math.round(Math.max(200, cal - p * 4 - f * 9) / 4 / 5) * 5;
    const w = Math.max(1750, Math.min(5000, Math.round((weightKg * 35 + daysPerWeek * 60) / 250) * 250));

    setCalories(cal);
    setProtein(p);
    setFat(f);
    setCarbs(c);
    setWaterMl(w);
  };

  const finish = async (requestPush: boolean) => {
    if (requestPush && notifOptIn && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore browser notification errors
      }
    }
    if (profile) {
      await db.userProfiles.update(profile.id, {
        name: name.trim() || 'Athlete',
        age,
        heightCm,
        weightKg,
        biologicalSex: sex,
        dailyCalorieTarget: calories,
        dailyWaterTargetMl: waterMl,
        dailyProteinTargetGrams: protein,
        dailyCarbsTargetGrams: carbs,
        dailyFatTargetGrams: fat,
      });
    }
    setPersonalityTone(tone);
    setWeightUnit(unitSys === 'metric' ? 'kg' : 'lbs');
    setWaterUnit(unitSys === 'metric' ? 'ml' : 'oz');
    localStorage.setItem('workoutTargetDaysPerWeek', String(daysPerWeek));
    localStorage.setItem('preferredTrainingSplit', split);
    localStorage.setItem('preferredEquipmentLevel', equipment);
    localStorage.setItem('primaryFitnessGoal', goal);
    await reloadAll();
    setHasOnboarded(true);
    showSuccess('Welcome to EmberFit!');
  };

  const next = () => {
    if (step === 3) recalculate();
    if (step < totalSteps - 1) setStep((s) => s + 1);
    else void finish(true);
  };

  const totalInches = Math.round(heightCm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;

  return (
    <div className="fixed inset-0 z-50 bg-[#000000] flex flex-col max-w-md mx-auto">
      {/* Header */}
      <div className="px-5 pt-4 pb-2 space-y-3">
        <div className="flex items-center justify-between">
          {step > 0 ? (
            <button
              onClick={() => setStep((s) => s - 1)}
              className="flex items-center gap-1 text-sm font-semibold text-white/75"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <span className="w-14" />
          )}
          <span className="text-xs font-bold text-white/50">
            Step {step + 1} of {totalSteps}
          </span>
          <button onClick={() => void finish(false)} className="w-14 text-right text-sm font-bold text-violet-400">
            Skip
          </button>
        </div>
        <div className="flex gap-1.5">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all ${
                i <= step ? 'bg-violet-500' : 'bg-white/15'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-3 space-y-5">
        {step === 0 && (
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center space-y-2 pt-2">
              <EmberAvatar stage="Flame" mood={tone === 'Fiery' ? 'Hyped' : 'Energized'} size={90} />
              <h1 className="text-2xl font-black">Meet Ember</h1>
              <p className="text-sm text-white/65">Your adaptive companion who evolves as you lift, hydrate, and recover.</p>
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black tracking-widest uppercase text-violet-400">
                What should Ember call you?
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your first name (optional)"
                className="w-full px-4 py-3 rounded-2xl bg-white/8 border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-violet-400"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black tracking-widest uppercase text-violet-400">
                Choose Ember&apos;s Voice &amp; Tone
              </label>
              {PERSONALITY_TONES.map((item) => (
                <button
                  key={item.tone}
                  onClick={() => setTone(item.tone)}
                  className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between ${
                    tone === item.tone ? 'bg-violet-500/15 border-violet-400/50' : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold">{item.tone}</div>
                    <div className="text-[11px] text-white/60">{item.subtitle}</div>
                  </div>
                  {tone === item.tone && <Sparkles className="w-4 h-4 text-violet-400" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-black">What&apos;s your main focus?</h1>
              <p className="text-sm text-white/65">We&apos;ll calibrate your daily calories, protein, and hydration.</p>
            </div>
            {GOALS.map((g) => (
              <button
                key={g.id}
                onClick={() => setGoal(g.id)}
                className={`w-full text-left p-4 rounded-2xl border flex items-center justify-between ${
                  goal === g.id ? 'bg-violet-500/15 border-violet-400/50' : 'bg-white/5 border-white/10'
                }`}
              >
                <div>
                  <div className="text-base font-bold">{g.id}</div>
                  <div className="text-xs text-white/60">{g.sub}</div>
                </div>
                {goal === g.id && <Flame className="w-5 h-5 text-violet-400" />}
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-black">About You</h1>
              <p className="text-xs text-white/65">Used only on-device to calculate your daily energy and water needs.</p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white/5 border border-white/10">
              {(['metric', 'imperial'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setUnitSys(u)}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    unitSys === u ? 'bg-violet-500 text-white' : 'text-white/60'
                  }`}
                >
                  {u === 'metric' ? 'Metric (kg / cm)' : 'Imperial (lbs / ft-in)'}
                </button>
              ))}
            </div>

            <div className="glass-card rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Biological Sex</span>
                <div className="flex gap-1 bg-white/5 p-1 rounded-xl">
                  {(['male', 'female'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setSex(s)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold capitalize ${
                        sex === s ? 'bg-violet-500 text-white' : 'text-white/60'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Age</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-violet-400">{age} yrs</span>
                  <button onClick={() => setAge((a) => Math.max(14, a - 1))} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setAge((a) => Math.min(90, a + 1))} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Height</span>
                  <span className="text-violet-400 font-black">
                    {unitSys === 'metric' ? `${Math.round(heightCm)} cm` : `${feet}' ${inches}"`}
                  </span>
                </div>
                <input
                  type="range"
                  min={140}
                  max={220}
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Current Weight</span>
                  <span className="text-violet-400 font-black">
                    {unitSys === 'metric' ? `${weightKg.toFixed(1)} kg` : `${Math.round(weightKg * 2.20462)} lbs`}
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={180}
                  step={0.5}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black tracking-widest uppercase text-violet-400">Activity Level</span>
              {ACTIVITIES.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setActivity(a.id)}
                  className={`w-full text-left p-3 rounded-2xl border ${
                    activity === a.id ? 'bg-violet-500/15 border-violet-400/50' : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="text-sm font-bold">{a.id}</div>
                  <div className="text-[11px] text-white/55">{a.sub}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-black">Your Training Rhythm</h1>
              <p className="text-xs text-white/65">Tailors workout splits and recovery tracking from Day 1.</p>
            </div>
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex justify-between text-xs font-black text-pink-400 uppercase">
                <span>Workouts Per Week</span>
                <span className="text-white">{daysPerWeek} days / wk</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDaysPerWeek(d)}
                    className={`py-2.5 rounded-xl font-black text-sm ${
                      daysPerWeek === d ? 'bg-pink-500 text-black' : 'bg-white/10 text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black tracking-widest uppercase text-violet-400">Preferred Split</span>
              {(['Push / Pull / Legs', 'Upper / Lower', 'Full Body', 'Custom / Flexible'] as SplitId[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setSplit(s)}
                  className={`w-full text-left p-3.5 rounded-2xl border text-sm font-bold ${
                    split === s ? 'bg-violet-500/15 border-violet-400/50' : 'bg-white/5 border-white/10'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black tracking-widest uppercase text-violet-400">Equipment Access</span>
              <div className="grid grid-cols-3 gap-2">
                {(['Full Gym', 'Dumbbells / Home', 'Bodyweight'] as EquipmentId[]).map((eq) => (
                  <button
                    key={eq}
                    onClick={() => setEquipment(eq)}
                    className={`p-3 rounded-2xl text-xs font-bold text-center ${
                      equipment === eq ? 'bg-violet-500 text-black' : 'bg-white/5 text-white border border-white/10'
                    }`}
                  >
                    <Dumbbell className="w-4 h-4 mx-auto mb-1" />
                    {eq}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-black">Your Ember Blueprint</h1>
              <p className="text-xs text-white/65">
                Calculated for {goal.toLowerCase()} at {daysPerWeek} sessions/week. Fine-tune anytime.
              </p>
            </div>

            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-[10px] font-black text-pink-400 tracking-wider">DAILY CALORIES</div>
                  <div className="text-2xl font-black">
                    {calories} <span className="text-xs text-white/60">kcal</span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-black text-cyan-400 tracking-wider">DAILY WATER</div>
                  <div className="text-2xl font-black">
                    {unitSys === 'metric' ? waterMl : Math.round(waterMl / 29.5735)}{' '}
                    <span className="text-xs text-white/60">{unitSys === 'metric' ? 'ml' : 'oz'}</span>
                  </div>
                </div>
              </div>
              <div className="h-px bg-white/10" />
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[10px] font-black text-rose-400">PROTEIN</div>
                  <div className="text-xl font-black">{protein}g</div>
                </div>
                <div>
                  <div className="text-[10px] font-black text-lime-400">CARBS</div>
                  <div className="text-xl font-black">{carbs}g</div>
                </div>
                <div>
                  <div className="text-[10px] font-black text-amber-400">FAT</div>
                  <div className="text-xl font-black">{fat}g</div>
                </div>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-4 space-y-3">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span>Calories</span>
                  <span className="text-pink-400">{calories} kcal</span>
                </div>
                <input type="range" min={1200} max={4500} step={50} value={calories} onChange={(e) => setCalories(Number(e.target.value))} className="w-full accent-pink-500" />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span>Protein</span>
                  <span className="text-rose-400">{protein} g</span>
                </div>
                <input type="range" min={60} max={300} step={5} value={protein} onChange={(e) => setProtein(Number(e.target.value))} className="w-full accent-rose-500" />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span>Hydration</span>
                  <span className="text-cyan-400">{waterMl} ml</span>
                </div>
                <input type="range" min={1500} max={5000} step={100} value={waterMl} onChange={(e) => setWaterMl(Number(e.target.value))} className="w-full accent-cyan-400" />
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-black">Stay Effortlessly in Sync</h1>
              <p className="text-xs text-white/65">Works 100% offline as a free installable PWA.</p>
            </div>

            <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-cyan-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Hydration Reminders</div>
                  <div className="text-[11px] text-white/55">Browser notifications &amp; floating reminder pill</div>
                </div>
              </div>
              <input type="checkbox" checked={notifOptIn} onChange={(e) => setNotifOptIn(e.target.checked)} className="w-5 h-5 accent-cyan-400" />
            </div>

            <div className="glass-card rounded-2xl p-4 flex items-center gap-3">
              <Mic className="w-5 h-5 text-violet-400 shrink-0" />
              <div>
                <div className="text-sm font-bold">Voice &amp; Quick Text Logging</div>
                <div className="text-[11px] text-white/55">Tap the floating Log button anytime to speak or type sets, water &amp; meals.</div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 flex items-center gap-2.5 text-xs text-emerald-200">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>100% private on-device IndexedDB storage. Add to Home Screen for full-screen app mode.</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="p-5 space-y-2 border-t border-white/10">
        <button
          onClick={next}
          className="w-full py-3.5 rounded-full bg-gradient-to-r from-violet-500 to-pink-500 font-bold text-white flex items-center justify-center gap-2 shadow-lg shadow-violet-500/30"
        >
          <span>{step === totalSteps - 1 ? 'Enable & Start' : 'Continue'}</span>
          {step === totalSteps - 1 ? <Zap className="w-4 h-4" /> : <Heart className="w-4 h-4" />}
        </button>
        {step === totalSteps - 1 && (
          <button
            onClick={() => void finish(false)}
            className="w-full text-center text-xs text-white/60 py-1"
          >
            Start without notifications
          </button>
        )}
      </div>
    </div>
  );
};
