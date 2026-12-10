import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Droplets, Flame, Leaf, Mic, RotateCcw, Sparkles, X } from 'lucide-react';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { SECTION_COLORS, type EmberMood, type EmberStage, type SectionKey } from './types/models';
import { TodayView } from './views/TodayView';
import { WorkoutsView } from './views/WorkoutsView';
import { HydrationView } from './views/HydrationView';
import { FuelAndStashView } from './views/FuelAndStashView';
import { LogMealModal } from './components/LogMealModal';
import { db } from './db/database';
import { clearWorkoutDraft, createWorkoutDraft, readWorkoutDraft, writeWorkoutDraft } from './db/workoutDraft';
import { OnboardingModal } from './components/OnboardingModal';
import { EmberCompanionModal } from './components/EmberCompanionModal';
import { AccountModal } from './components/AccountModal';
import { QuickLogWorkoutModal } from './components/QuickLogWorkoutModal';
import { StartLiveWorkoutModal } from './components/StartLiveWorkoutModal';
import { ActiveWorkoutModal, type LiveWorkoutConfig } from './components/ActiveWorkoutModal';
import { VoiceLoggingModal } from './components/VoiceLoggingModal';
import { LiveIslandPill } from './components/LiveIslandPill';

const AppShell: React.FC = () => {
  const {
    ready, supplies, effectiveDate, reloadAll, showUndo, showError,
    hasOnboarded,
    bannerError,
    bannerSuccess,
    undoBanner,
    triggerUndo,
    dismissError,
  } = useAppState();

  const [tab, setTab] = useState<SectionKey>(() => {
    const saved = localStorage.getItem('emberfit.selectedTab');
    return saved === 'workouts' || saved === 'hydration' || saved === 'nutrition' ? saved : 'today';
  });
  const [emberModal, setEmberModal] = useState<{
    stage: EmberStage;
    mood: EmberMood;
    streak: number;
    grace: boolean;
  } | null>(null);
  const [showAccount, setShowAccount] = useState(false);
  const [quickLogSplit, setQuickLogSplit] = useState<string | null>(null);
  const [starterExercise, setStarterExercise] = useState<string | null>(null);
  const [liveWorkoutConfig, setLiveWorkoutConfig] = useState<LiveWorkoutConfig | null>(null);
  const [showVoice, setShowVoice] = useState(false);
  const [showMeal, setShowMeal] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const draft = readWorkoutDraft();
    if (draft) void db.workoutSessions.get(draft.id).then(saved => {
      if (cancelled) return;
      if (saved) clearWorkoutDraft();
      else setLiveWorkoutConfig(draft.config);
    }).catch(() => showError('Could not restore your workout. Reload to try again.'));
    return () => { cancelled = true; };
  }, [ready, showError]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#06070B] flex items-center justify-center text-white/60 text-sm font-bold">
        Loading EmberFit...
      </div>
    );
  }

  const accent = SECTION_COLORS[tab];

  return (
    <div className="min-h-screen bg-black text-white relative overflow-x-hidden">
      {/* Ambient Royal Mesh Glow */}
      <div
        className="pointer-events-none fixed inset-0 transition-all duration-700 opacity-30"
        style={{
          background: `radial-gradient(circle at 50% 24%, ${accent}38, transparent 52%), radial-gradient(circle at 85% 90%, ${accent}1A, transparent 45%)`,
        }}
      />

      <LiveIslandPill onOpenWorkouts={() => setStarterExercise('Barbell Bench Press')} />

      {/* Floating Feedback / Undo Banner */}
      {(bannerError || undoBanner || bannerSuccess) && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4 space-y-2 pointer-events-auto">
          {bannerError && (
            <div className="rounded-xl bg-[#330D0D] border border-red-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold shadow-xl">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{bannerError}</span>
              </div>
              <button onClick={dismissError}><X className="w-4 h-4 text-white/60" /></button>
            </div>
          )}
          {undoBanner && (
            <div className="rounded-2xl bg-[#1E1E24] border border-orange-400/45 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold shadow-xl">
              <div className="flex items-center gap-2 min-w-0">
                <RotateCcw className="w-4 h-4 text-orange-400 shrink-0" />
                <span className="truncate">{undoBanner.message}</span>
              </div>
              <button
                onClick={() => void triggerUndo()}
                className="px-3 py-1 rounded-full bg-orange-400 text-black font-black shrink-0"
              >
                Undo
              </button>
            </div>
          )}
          {bannerSuccess && (
            <div className="rounded-xl bg-[#0D2E14] border border-emerald-400/40 px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold shadow-xl">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{bannerSuccess}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Content */}
      <main className="relative max-w-screen-sm mx-auto px-4 app-content">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {tab === 'today' && (
              <TodayView
                onOpenEmber={(stage, mood, streak, grace) => setEmberModal({ stage, mood, streak, grace })}
                onOpenAccount={() => setShowAccount(true)}
                onQuickWorkout={() => setQuickLogSplit('Push Day')}
                onQuickFood={() => setShowMeal(true)}
              />
            )}
            {tab === 'workouts' && (
              <WorkoutsView
                onStartLive={(ex) => setStarterExercise(ex ?? 'Barbell Bench Press')}
                onQuickLog={(split) => setQuickLogSplit(split ?? 'Push Day')}
              />
            )}
            {tab === 'hydration' && <HydrationView />}
            {tab === 'nutrition' && (
              <FuelAndStashView onAddMeal={() => setShowMeal(true)} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Floating Voice Log + Edge-to-Edge Bottom Tab Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 max-w-screen-sm mx-auto pointer-events-none flex flex-col">
        <div className="flex justify-end px-4 pb-2.5">
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={() => setShowVoice(true)}
            className="pointer-events-auto flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-gradient-to-r from-pink-500 to-orange-400 text-black font-black text-xs shadow-[0_8px_24px_rgba(255,20,148,0.45)]"
          >
            <Mic className="w-4 h-4" /> Log
          </motion.button>
        </div>

        <nav className="pointer-events-auto grid grid-cols-4 bg-[#14141C]/95 backdrop-blur-2xl border-t border-white/10 px-2 app-tab-bar">
          {[
            { id: 'today' as SectionKey, label: 'Today', icon: Sparkles, color: SECTION_COLORS.today },
            { id: 'workouts' as SectionKey, label: 'Workouts', icon: Flame, color: SECTION_COLORS.workouts },
            { id: 'hydration' as SectionKey, label: 'Hydration', icon: Droplets, color: SECTION_COLORS.hydration },
            { id: 'nutrition' as SectionKey, label: 'Fuel & Stash', icon: Leaf, color: SECTION_COLORS.nutrition },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setTab(item.id);
                  localStorage.setItem('emberfit.selectedTab', item.id);
                  window.scrollTo(0, 0);
                }}
                className="relative py-1 flex flex-col items-center gap-1 transition"
              >
                <Icon className="w-5 h-5" style={{ color: active ? item.color : 'rgba(255,255,255,0.5)' }} />
                <span className="text-[10px] font-semibold" style={{ color: active ? item.color : 'rgba(255,255,255,0.5)' }}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {!hasOnboarded && <OnboardingModal key="onboarding" />}
        {emberModal && (
          <EmberCompanionModal
            key="ember"
            stage={emberModal.stage}
            mood={emberModal.mood}
            streakDays={emberModal.streak}
            isGraceActive={emberModal.grace}
            onClose={() => setEmberModal(null)}
          />
        )}
        {showMeal && (
          <LogMealModal key="meal" supplies={supplies} effectiveDate={effectiveDate}
            onClose={() => setShowMeal(false)}
            onSaved={async (meal) => {
              await reloadAll();
              showUndo(`Logged ${meal.name}`, async () => { await db.foodLogs.delete(meal.id); });
            }}
          />
        )}
        {showAccount && <AccountModal key="account" onClose={() => setShowAccount(false)} />}
        {quickLogSplit && <QuickLogWorkoutModal key="quicklog" initialSplit={quickLogSplit} onClose={() => setQuickLogSplit(null)} />}
        {starterExercise && (
          <StartLiveWorkoutModal
            key="starter"
            initialExercise={starterExercise}
            onBegin={(cfg) => {
              setStarterExercise(null);
              if (liveWorkoutConfig) return;
              try { writeWorkoutDraft(createWorkoutDraft(cfg)); setLiveWorkoutConfig(cfg); }
              catch { showError('Could not start a recoverable workout. Enable browser storage and try again.'); }
            }}
            onClose={() => setStarterExercise(null)}
          />
        )}
        {liveWorkoutConfig && (
          <ActiveWorkoutModal
            key="live"
            config={liveWorkoutConfig}
            onOpenVoice={() => setShowVoice(true)}
            onRestore={() => setLiveWorkoutConfig(liveWorkoutConfig)}
            onClose={() => setLiveWorkoutConfig(null)}
          />
        )}
        {showVoice && (
          <VoiceLoggingModal
            key="voice"
            onClose={() => setShowVoice(false)}
            onStartLiveWorkout={() => setStarterExercise('Barbell Bench Press')}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}

export default App;
