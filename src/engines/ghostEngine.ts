import type { SetEntry, WorkoutSession } from '../types/models';

export type GhostKind = 'last' | 'best' | 'avg3';
export type GhostStatus = 'ahead' | 'level' | 'behind' | 'none';

export interface GhostBaseline {
  kind: GhostKind;
  sets: { setNumber: number; weightKg: number; reps: number; volumeKg: number }[];
  totalVolumeKg: number;
  sessionCount: number;
}

export interface GhostComparison {
  status: GhostStatus;
  userVolumeKg: number;
  ghostVolumeKg: number;
  deltaKg: number;
  beatenSetsCount: number;
  totalSetsCount: number;
  baseline: GhostBaseline | null;
}

export function computeGhostBaseline(
  exerciseName: string,
  sessions: WorkoutSession[],
  kind: GhostKind = 'last',
  excludeSessionId?: string
): GhostBaseline | null {
  const matching = sessions
    .filter((s) => s.isCompleted && s.id !== excludeSessionId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((s) => {
      const ex = s.exercises.find(
        (e) => e.exerciseName.toLowerCase() === exerciseName.trim().toLowerCase()
      );
      if (!ex) return null;
      const workingSets = ex.sets.filter((set) => set.isCompleted && !set.isWarmup);
      if (workingSets.length === 0) return null;
      const vol = workingSets.reduce((acc, st) => acc + st.weightKg * st.reps, 0);
      return { sets: workingSets, vol };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (matching.length === 0) return null;

  if (kind === 'last') {
    const target = matching[0];
    return {
      kind,
      sets: target.sets.map((s, i) => ({
        setNumber: i + 1,
        weightKg: s.weightKg,
        reps: s.reps,
        volumeKg: s.weightKg * s.reps,
      })),
      totalVolumeKg: target.vol,
      sessionCount: matching.length,
    };
  }

  if (kind === 'best') {
    const best = matching.reduce((a, b) => (b.vol > a.vol ? b : a), matching[0]);
    return {
      kind,
      sets: best.sets.map((s, i) => ({
        setNumber: i + 1,
        weightKg: s.weightKg,
        reps: s.reps,
        volumeKg: s.weightKg * s.reps,
      })),
      totalVolumeKg: best.vol,
      sessionCount: matching.length,
    };
  }

  // avg3
  const recent = matching.slice(0, 3);
  const maxSets = Math.max(...recent.map((r) => r.sets.length));
  const avgSets = Array.from({ length: maxSets }, (_, idx) => {
    const atIdx = recent.map((r) => r.sets[idx]).filter(Boolean);
    const avgW = atIdx.reduce((a, b) => a + b.weightKg, 0) / atIdx.length;
    const avgR = Math.round(atIdx.reduce((a, b) => a + b.reps, 0) / atIdx.length);
    return {
      setNumber: idx + 1,
      weightKg: Math.round(avgW * 2) / 2,
      reps: avgR,
      volumeKg: Math.round(avgW * 2) / 2 * avgR,
    };
  });
  return {
    kind,
    sets: avgSets,
    totalVolumeKg: avgSets.reduce((a, b) => a + b.volumeKg, 0),
    sessionCount: matching.length,
  };
}

export function compareWithGhost(
  exerciseName: string,
  currentSets: SetEntry[],
  sessions: WorkoutSession[],
  kind: GhostKind = 'last',
  excludeSessionId?: string
): GhostComparison {
  const baseline = computeGhostBaseline(exerciseName, sessions, kind, excludeSessionId);
  const workingUser = currentSets.filter((s) => s.isCompleted && !s.isWarmup);
  const userVolumeKg = workingUser.reduce((a, s) => a + s.weightKg * s.reps, 0);

  if (!baseline) {
    return {
      status: 'none',
      userVolumeKg,
      ghostVolumeKg: 0,
      deltaKg: 0,
      beatenSetsCount: 0,
      totalSetsCount: workingUser.length,
      baseline: null,
    };
  }

  let beatenSetsCount = 0;
  workingUser.forEach((s, i) => {
    const ghostSet = baseline.sets[i];
    if (!ghostSet || s.weightKg * s.reps > ghostSet.volumeKg) {
      beatenSetsCount += 1;
    }
  });

  const deltaKg = userVolumeKg - baseline.totalVolumeKg;
  let status: GhostStatus = 'level';
  if (deltaKg > 0.5) status = 'ahead';
  else if (deltaKg < -0.5) status = 'behind';

  return {
    status,
    userVolumeKg,
    ghostVolumeKg: baseline.totalVolumeKg,
    deltaKg,
    beatenSetsCount,
    totalSetsCount: workingUser.length,
    baseline,
  };
}
