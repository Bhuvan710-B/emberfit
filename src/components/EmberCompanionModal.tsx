import React, { useState } from 'react';
import { Droplets, Flame, Moon, Pencil, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { EmberAvatar, MOOD_COLORS } from './EmberAvatar';
import { IosSheet } from './MotionPrimitives';
import { PERSONALITY_TONES, type EmberMood, type EmberStage } from '../types/models';
import { getEmberStageInfo, getToneGreeting } from '../engines/emberEngine';
import { useAppState } from '../context/AppStateContext';

interface Props {
  stage: EmberStage;
  mood: EmberMood;
  streakDays: number;
  isGraceActive: boolean;
  onClose: () => void;
}

const STAGE_NUMBER: Record<EmberStage, number> = {
  Spark: 1,
  Ember: 2,
  Flame: 3,
  Blaze: 4,
  Inferno: 5,
  Starfire: 6,
};

const NEXT_STAGE_NAME: Record<EmberStage, string> = {
  Spark: 'Ember',
  Ember: 'Flame',
  Flame: 'Blaze',
  Blaze: 'Inferno',
  Inferno: 'Starfire',
  Starfire: 'Max',
};

export const EmberCompanionModal: React.FC<Props> = ({
  stage,
  mood,
  streakDays,
  isGraceActive,
  onClose,
}) => {
  const { personalityTone, setPersonalityTone, profile, effectiveDate } = useAppState();
  const [companionName, setCompanionName] = useState(() => localStorage.getItem('companionName') || 'Ember');
  const [editingName, setEditingName] = useState(false);

  const stageInfo = getEmberStageInfo(stage);
  const moodColor = MOOD_COLORS[mood].mid;
  const coreColor = MOOD_COLORS[mood].core;
  const progress = Math.min(100, Math.round((streakDays / stageInfo.nextDays) * 100));
  const daysRemaining = Math.max(0, stageInfo.nextDays - streakDays);
  const todayShort = effectiveDate.toLocaleDateString(undefined, { weekday: 'short' });

  const saveName = (next: string) => {
    const clean = next.trim() || 'Ember';
    setCompanionName(clean);
    localStorage.setItem('companionName', clean);
    setEditingName(false);
  };

  const weeklyDays = [
    { day: 'Mon', mood: 'Hydrated', icon: Droplets, color: '#38BDF8' },
    { day: 'Tue', mood: 'Hyped', icon: Sparkles, color: '#CBD5E1' },
    { day: 'Wed', mood: 'Energized', icon: Zap, color: '#FACC15' },
    { day: 'Thu', mood: 'Hydrated', icon: Droplets, color: '#67E8F9' },
    { day: 'Fri', mood: 'Hyped', icon: Sparkles, color: '#CBD5E1' },
    { day: 'Sat', mood: 'Energized', icon: Zap, color: '#FACC15' },
    { day: 'Sun', mood: 'Hydrated', icon: Droplets, color: '#38BDF8' },
  ];

  return (
    <IosSheet onClose={onClose}>
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-8 space-y-5">
        {/* Top Bar */}
        <div className="relative flex items-center justify-center pt-1">
          <span className="text-base font-bold text-white">Companion</span>
          <button
            onClick={onClose}
            className="absolute right-0 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white"
          >
            Done
          </button>
        </div>

        {/* Title + Edit Name */}
        <div className="text-center space-y-1">
          {editingName ? (
            <input
              autoFocus
              value={companionName}
              onChange={(e) => setCompanionName(e.target.value)}
              onBlur={() => saveName(companionName)}
              onKeyDown={(e) => e.key === 'Enter' && saveName(companionName)}
              className="text-center text-2xl font-black bg-white/10 rounded-xl px-3 py-1 text-white focus:outline-none"
            />
          ) : (
            <div className="inline-flex items-center gap-2">
              <h2 className="text-2xl font-black">{companionName}</h2>
              <button
                onClick={() => setEditingName(true)}
                aria-label="Rename companion"
                className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white/65"
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
            </div>
          )}
          <p className="text-xs text-white/55">Your Living Flame Spirit</p>
        </div>

        {/* Stage Ambient Glow */}
        <div className="relative h-44 flex items-center justify-center">
          <div
            className="pointer-events-none absolute w-56 h-56 rounded-full blur-3xl opacity-35"
            style={{ background: `radial-gradient(circle, ${coreColor}, ${moodColor}, transparent 70%)` }}
          />
          <EmberAvatar stage={stage} mood={mood} size={88} />
        </div>

        {/* Mood & Stage Pills */}
        <div className="flex items-center justify-center gap-2.5">
          <span
            className="px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5"
            style={{ borderColor: `${moodColor}66`, color: '#E2E8F0', backgroundColor: `${moodColor}22` }}
          >
            {mood === 'Sleepy' ? <Moon className="w-3.5 h-3.5 text-indigo-300" /> : <Zap className="w-3.5 h-3.5 text-amber-300" />}
            {mood}
          </span>
          <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/8 border border-white/12 text-white flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            Stage {STAGE_NUMBER[stage]} • {stage}
          </span>
        </div>

        {/* Description & Mood Quote */}
        <div className="text-center space-y-2 px-2">
          <p className="text-xs font-medium text-white/90">{stageInfo.description}</p>
          <p className="text-[11px] text-white/55 leading-relaxed">
            {getToneGreeting(personalityTone, mood, profile?.name ?? 'Athlete')}
          </p>
        </div>

        {/* Evolution Progress Card */}
        <div className="glass-card rounded-2xl p-4 space-y-2.5 border border-orange-500/25">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-orange-400 text-[10px] font-black tracking-widest uppercase">
              Evolution Progress
            </span>
            <span className="text-white text-xs font-bold">
              {stage === 'Starfire' ? 'Max Evolution' : `${daysRemaining} days to ${NEXT_STAGE_NAME[stage]}`}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between gap-3 text-[11px] text-white/55">
            <span>Current: Day {streakDays}</span>
            <span className="whitespace-nowrap">{stageInfo.range}</span>
          </div>
          {isGraceActive && (
            <div className="flex items-center gap-2 pt-1 text-xs text-emerald-400 font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Ember Shield active: 1 missed rest day forgiven.
            </div>
          )}
        </div>

        {/* How Ember Felt This Week */}
        <div className="glass-card rounded-2xl p-4 space-y-3 border border-orange-500/25">
          <div className="flex items-center justify-between">
            <span className="text-orange-400 text-[10px] font-black tracking-widest uppercase flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" /> How Ember Felt This Week
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
              ● 94% Stability
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {weeklyDays.map((d) => {
              const Icon = d.icon;
              const isToday = todayShort.toLowerCase().startsWith(d.day.toLowerCase());
              return (
                <div key={d.day} className="space-y-1">
                  <div className={`text-[10px] font-bold ${isToday ? 'text-white' : 'text-white/45'}`}>{d.day}</div>
                  <div
                    className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center ${
                      isToday ? 'border-2 border-cyan-300 shadow-[0_0_12px_rgba(0,224,255,0.45)]' : 'border border-white/10'
                    }`}
                    style={{ backgroundColor: `${d.color}20` }}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: d.color }} />
                  </div>
                  <div className="text-[8px] text-white/60 truncate">{d.mood}</div>
                </div>
              );
            })}
          </div>

          <div className="pt-1 border-t border-white/10 text-[11px] text-white/75 flex items-start gap-2">
            <span className="text-orange-400 font-black text-sm leading-none">&ldquo;</span>
            <span>You gave me incredible energy all week! Even on rest days, your consistency kept me glowing.</span>
          </div>
        </div>

        {/* Voice & Tone */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-black tracking-widest uppercase text-violet-400">
            <Sparkles className="w-3.5 h-3.5" />
            Ember&apos;s Voice &amp; Tone
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PERSONALITY_TONES.map(({ tone, subtitle }) => {
              const active = personalityTone === tone;
              return (
                <button
                  key={tone}
                  onClick={() => setPersonalityTone(tone)}
                  className={`text-left p-3 rounded-xl border transition ${
                    active ? 'bg-violet-500/15 border-violet-400/60' : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="text-xs font-bold text-white">{tone}</div>
                  <div className="text-[10px] text-white/55 mt-0.5 leading-snug">{subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </IosSheet>
  );
};
