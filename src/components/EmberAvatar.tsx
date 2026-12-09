import React from 'react';
import type { EmberMood, EmberStage } from '../types/models';

interface Props {
  stage: EmberStage;
  mood: EmberMood;
  size?: number;
  listening?: boolean;
}

export const MOOD_COLORS: Record<EmberMood, { core: string; mid: string }> = {
  Energized: { core: '#FFF299', mid: '#FF730D' },
  Hydrated: { core: '#B3FAFF', mid: '#1ABFF2' },
  Thirsty: { core: '#D9994D', mid: '#A65926' },
  Hungry: { core: '#FFBF59', mid: '#F97316' },
  Sleepy: { core: '#A6B3D9', mid: '#4C5675' },
  Hyped: { core: '#FFFFFF', mid: '#FF1494' },
};

export const EmberAvatar: React.FC<Props> = ({ stage, mood, size = 40, listening = false }) => {
  const { core, mid } = MOOD_COLORS[mood];
  const hasEyes = stage !== 'Spark';
  const showHalo = stage === 'Blaze' || stage === 'Inferno' || stage === 'Starfire';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      {listening && (
        <>
          <span
            className="absolute inset-0 rounded-full border-2 animate-pulse-ring"
            style={{ borderColor: '#FF1494' }}
          />
          <span
            className="absolute -inset-3 rounded-full border animate-pulse-ring"
            style={{ borderColor: '#00E0FF', animationDelay: '0.45s' }}
          />
        </>
      )}

      {showHalo && (
        <span
          className="absolute inset-0 rounded-full blur-md opacity-45"
          style={{ background: `radial-gradient(circle, ${core}, ${mid}, transparent)` }}
        />
      )}

      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="animate-float-slow drop-shadow-[0_0_10px_rgba(255,115,13,0.45)]"
      >
        <defs>
          <linearGradient id={`ember-${stage}-${mood}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={mid} />
            <stop offset="70%" stopColor={core} />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        </defs>
        <path
          d="M32 8 C35 19 47 26 47 39 C47 48.5 40.3 56 32 56 C23.7 56 17 48.5 17 39 C17 32 20 26.5 24 22 C25.2 26 27.8 28 29.8 28 C31.5 28 32 16 32 8 Z"
          fill={`url(#ember-${stage}-${mood})`}
        />
        <path
          d="M32 28 C35 34 39 38 39 43 C39 47.5 35.9 51 32 51 C28.1 51 25 47.5 25 43 C25 38 29 34 32 28 Z"
          fill="#FFFFFF"
          opacity="0.72"
        />
        {hasEyes && (
          <>
            <circle cx="27.5" cy="40" r="2.1" fill="#11131A" />
            <circle cx="36.5" cy="40" r="2.1" fill="#11131A" />
          </>
        )}
      </svg>
    </div>
  );
};
