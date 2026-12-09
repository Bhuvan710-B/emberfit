import React, { useState } from 'react';
import { HelpCircle, Mic, MicOff, Minus, Plus, Send } from 'lucide-react';
import { EmberAvatar } from './EmberAvatar';
import { IosSheet } from './MotionPrimitives';
import { parseVoiceCommand, type VoiceParsedResult } from '../engines/voiceParser';
import { inferMuscleGroup } from '../engines/exerciseCatalog';
import { db, safeUUID } from '../db/database';
import { useAppState } from '../context/AppStateContext';
import type { FoodLog, WorkoutSession } from '../types/models';

const EXAMPLES = [
  'Bench press, 60 kilos, 8 reps',
  'Drank 500 ml of water',
  'Had two eggs and toast',
  'Same again',
  'Start workout',
  'Undo',
];

export const VoiceLoggingModal: React.FC<{ onClose: () => void; onStartLiveWorkout: () => void }> = ({
  onClose,
  onStartLiveWorkout,
}) => {
  const { sessions, effectiveDate, reloadAll, logWater, showUndo, showSuccess, triggerUndo, setLiveIsland } =
    useAppState();

  const [listening, setListening] = useState(false);
  const [autoSave, setAutoSave] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [inputText, setInputText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState<VoiceParsedResult | null>(null);

  // Editable overrides
  const [editEx, setEditEx] = useState('Barbell Bench Press');
  const [editWt, setEditWt] = useState(60);
  const [editReps, setEditReps] = useState(8);
  const [editWater, setEditWater] = useState(500);
  const [editMeal, setEditMeal] = useState('Quick Meal');
  const [editCal, setEditCal] = useState(240);

  const resolveRepeat = () => {
    for (const s of sessions) {
      if (!s.isCompleted) continue;
      const ex = s.exercises[s.exercises.length - 1];
      if (ex && ex.sets.length > 0) {
        const last = ex.sets[ex.sets.length - 1];
        return { name: ex.exerciseName, wt: last.weightKg, reps: last.reps };
      }
    }
    return { name: 'Barbell Bench Press', wt: 60, reps: 8 };
  };

  const executeResult = async (res: VoiceParsedResult, useOverrides: boolean) => {
    if (res.type === 'water') {
      await logWater(useOverrides ? editWater : res.amountMl);
      onClose();
      return;
    }
    if (res.type === 'workoutSet') {
      const rep = res.isRepeat ? resolveRepeat() : null;
      const name = useOverrides ? editEx : rep?.name ?? res.exerciseName;
      const wt = useOverrides ? editWt : rep?.wt ?? res.weightKg;
      const reps = useOverrides ? editReps : rep?.reps ?? res.reps;
      const session: WorkoutSession = {
        id: safeUUID(),
        name: `${name} Session`,
        date: effectiveDate.toISOString(),
        startedAt: effectiveDate.toISOString(),
        completedAt: effectiveDate.toISOString(),
        durationSeconds: 180,
        isCompleted: true,
        notes: 'Voice logged',
        exercises: [
          {
            id: safeUUID(),
            exerciseName: name,
            primaryMuscle: inferMuscleGroup(name),
            orderIndex: 0,
            sets: [
              {
                id: safeUUID(),
                setNumber: 1,
                exerciseName: name,
                weightKg: wt,
                reps,
                timestamp: effectiveDate.toISOString(),
                isCompleted: true,
                isPR: false,
                isWarmup: false,
                restSeconds: 90,
              },
            ],
          },
        ],
      };
      await db.workoutSessions.add(session);
      await reloadAll();
      showUndo(`Voice logged ${name}: ${wt}kg × ${reps}`, async () => {
        await db.workoutSessions.delete(session.id);
      });
      onClose();
      return;
    }
    if (res.type === 'meal') {
      const meal: FoodLog = {
        id: safeUUID(),
        name: useOverrides ? editMeal : res.name,
        mealType: 'Lunch',
        calories: useOverrides ? editCal : res.calories,
        proteinGrams: res.protein,
        carbsGrams: res.carbs,
        fatGrams: res.fat,
        timestamp: effectiveDate.toISOString(),
      };
      await db.foodLogs.add(meal);
      await reloadAll();
      showUndo(`Voice logged '${meal.name}'`, async () => {
        await db.foodLogs.delete(meal.id);
      });
      onClose();
      return;
    }
    if (res.type === 'workoutAction') {
      if (res.action === 'Start Workout') {
        onClose();
        onStartLiveWorkout();
        return;
      }
      setLiveIsland({ mode: 'none' });
      showSuccess(res.action);
      onClose();
      return;
    }
    if (res.type === 'undo') {
      await triggerUndo();
      onClose();
    }
  };

  const handleSentence = async (text: string) => {
    setTranscript(text);
    const res = parseVoiceCommand(text);
    setParsed(res);
    if (res.type === 'workoutSet') {
      const rep = res.isRepeat ? resolveRepeat() : null;
      setEditEx(rep?.name ?? res.exerciseName);
      setEditWt(rep?.wt ?? res.weightKg);
      setEditReps(rep?.reps ?? res.reps);
    } else if (res.type === 'water') {
      setEditWater(res.amountMl);
    } else if (res.type === 'meal') {
      setEditMeal(res.name);
      setEditCal(res.calories);
    }
    if (autoSave && res.type !== 'unknown' && res.type !== 'needsClarification') {
      await executeResult(res, false);
    }
  };

  const startMic = () => {
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setListening(false);
      showSuccess('Browser mic unavailable — type or tap a chip below!');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const spoken = e.results[0]?.[0]?.transcript ?? '';
      setListening(false);
      if (spoken) void handleSentence(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <IosSheet onClose={onClose} fullScreen>
      <div className="flex-1 flex flex-col p-5 overflow-hidden">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowHelp((h) => !h)}
          className="px-3 py-1.5 rounded-full bg-white/10 text-xs font-bold flex items-center gap-1.5"
        >
          <HelpCircle className="w-3.5 h-3.5 text-pink-400" /> What can I say?
        </button>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-bold text-white/75">
            <input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} className="accent-pink-500" />
            Just save it
          </label>
          <button onClick={onClose} className="px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-bold">
            Close
          </button>
        </div>
      </div>

      {showHelp ? (
        <div className="flex-1 overflow-y-auto no-scrollbar py-5 space-y-3">
          <h2 className="text-xl font-black">Voice Guide</h2>
          <div className="glass-card rounded-2xl p-4 space-y-2 text-xs text-white/80">
            <div className="font-black text-pink-400 uppercase">Examples</div>
            {EXAMPLES.map((ex) => (
              <div key={ex}>• &ldquo;{ex}&rdquo;</div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col items-center justify-center space-y-4 py-4">
          <EmberAvatar stage="Blaze" mood={listening ? 'Hyped' : 'Energized'} size={86} listening={listening} />
          <p className="text-sm font-bold text-center text-white/90">
            {listening ? 'Ember is listening...' : 'Tap the mic or type what you did.'}
          </p>
          {transcript && (
            <div className="px-3.5 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white/90">
              &ldquo;{transcript}&rdquo;
            </div>
          )}

          {parsed && (
            <div className="w-full glass-card rounded-2xl p-4 space-y-3 border border-pink-500/35">
              {parsed.type === 'workoutSet' && (
                <>
                  <div className="text-xs font-black text-pink-400 uppercase">
                    {parsed.isRepeat ? 'Repeat Set' : 'Workout Set'}
                  </div>
                  <input
                    value={editEx}
                    onChange={(e) => setEditEx(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/10 text-sm font-bold text-white"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditWt((w) => Math.max(0, w - 2.5))} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="text-sm font-bold">{editWt} kg</span>
                      <button onClick={() => setEditWt((w) => w + 2.5)} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditReps((r) => Math.max(1, r - 1))} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="text-sm font-bold">{editReps} reps</span>
                      <button onClick={() => setEditReps((r) => r + 1)} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <button onClick={() => void executeResult(parsed, true)} className="w-full py-2.5 rounded-full bg-pink-500 text-black font-black text-xs">
                    Save Set
                  </button>
                </>
              )}

              {parsed.type === 'water' && (
                <>
                  <div className="text-xs font-black text-cyan-400 uppercase">Hydration</div>
                  <div className="flex gap-1.5">
                    {[250, 500, 750, 1000].map((ml) => (
                      <button
                        key={ml}
                        onClick={() => setEditWater(ml)}
                        className={`flex-1 py-1.5 rounded-full text-xs font-bold ${editWater === ml ? 'bg-cyan-400 text-black' : 'bg-white/10'}`}
                      >
                        {ml}ml
                      </button>
                    ))}
                  </div>
                  <button onClick={() => void executeResult(parsed, true)} className="w-full py-2.5 rounded-full bg-cyan-400 text-black font-black text-xs">
                    Save {editWater} ml Water
                  </button>
                </>
              )}

              {parsed.type === 'meal' && (
                <>
                  <div className="text-xs font-black text-lime-400 uppercase">Meal</div>
                  <input
                    value={editMeal}
                    onChange={(e) => setEditMeal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/10 text-sm font-bold text-white"
                  />
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{editCal} kcal</span>
                    <div className="flex gap-1.5">
                      <button onClick={() => setEditCal((c) => Math.max(0, c - 25))} className="px-2 py-1 rounded bg-white/10">-25</button>
                      <button onClick={() => setEditCal((c) => c + 25)} className="px-2 py-1 rounded bg-white/10">+25</button>
                    </div>
                  </div>
                  <button onClick={() => void executeResult(parsed, true)} className="w-full py-2.5 rounded-full bg-lime-400 text-black font-black text-xs">
                    Save Meal
                  </button>
                </>
              )}

              {(parsed.type === 'workoutAction' || parsed.type === 'undo') && (
                <button onClick={() => void executeResult(parsed, true)} className="w-full py-2.5 rounded-full bg-amber-400 text-black font-black text-xs">
                  Confirm: {parsed.summary}
                </button>
              )}

              {(parsed.type === 'needsClarification' || parsed.type === 'unknown') && (
                <div className="text-xs text-amber-300">
                  {parsed.type === 'needsClarification'
                    ? parsed.prompt
                    : 'Didn’t catch that clearly — try "Bench press 60 kg 8 reps" or "Drank 500 ml water".'}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mic + Quick Test Bar */}
      <div className="space-y-2.5 pt-2">
        <button
          onClick={listening ? () => setListening(false) : startMic}
          className={`w-full py-3.5 rounded-full font-black text-sm flex items-center justify-center gap-2 ${
            listening ? 'bg-rose-500 text-white' : 'bg-pink-500 text-black'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {listening ? 'Stop Listening' : 'Tap to Speak'}
        </button>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {EXAMPLES.map((chip) => (
            <button
              key={chip}
              onClick={() => void handleSentence(chip)}
              className="shrink-0 px-3 py-1.5 rounded-full bg-white/10 text-[11px] font-semibold text-white/85"
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputText.trim()) {
                const t = inputText;
                setInputText('');
                void handleSentence(t);
              }
            }}
            placeholder="Type what you would say..."
            className="flex-1 px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-xs text-white"
          />
          <button
            onClick={() => {
              if (!inputText.trim()) return;
              const t = inputText;
              setInputText('');
              void handleSentence(t);
            }}
            className="px-3.5 py-2 rounded-xl bg-pink-500 text-black font-black text-xs flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" /> Log
          </button>
        </div>
      </div>
      </div>
    </IosSheet>
  );
};
