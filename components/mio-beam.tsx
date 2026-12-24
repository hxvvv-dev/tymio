'use client';

import {lazy, Suspense, useSyncExternalStore} from 'react';
import {useTheme} from 'next-themes';

const BorderBeam = lazy(() => import('border-beam'));
const VoiceBeam = lazy(() => import('voice-glow'));
const motionQuery = '(prefers-reduced-motion: no-preference) and (forced-colors: none)';
function subscribe(onChange: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
const motionAllowed = () => window.matchMedia(motionQuery).matches;
const serverSnapshot = () => false;

type BeamProps = {
  active?: boolean;
  radius: number;
  darkSurface?: boolean;
  variant?: 'quote' | 'field' | 'search';
};

// Keep clipping and animation off the controls and their focus rings.
export function MioBeam({active = true, radius, darkSurface, variant = 'quote'}: BeamProps) {
  const enabled = useSyncExternalStore(subscribe, motionAllowed, serverSnapshot);
  const {resolvedTheme} = useTheme();
  if (!enabled) return null;
  return <Suspense fallback={null}>
    <BorderBeam className={variant === 'quote' ? 'mio-beam' : 'field-beam'}
      aria-hidden="true" size={variant === 'field' ? 'md' : 'sm'} colorVariant="ice" staticColors
      active={active} duration={variant === 'quote' ? 1.9 : variant === 'search' ? 5 : 4}
      borderRadius={radius}
      theme={darkSurface || resolvedTheme === 'dark' ? 'dark' : 'light'}
      style={{position:'absolute', inset:variant === 'quote' ? -1 : 0, borderRadius:'inherit', pointerEvents:'none'}}>
      {null}
    </BorderBeam>
  </Suspense>;
}

const blues = ['#156bff', '#28a5ff', '#87d7ff', '#ffffff', '#9cddff', '#429aff', '#165dff'];
const band = {core: '#ffffff', above: '#88d5ff', mid: '#348fff', below: '#185cff'};

// VoiceBeam samples this on its own frame loop while Mio prepares a reply.
function thinkingMotion() {
  const phase = performance.now() * Math.PI / 1300;
  return {gather: 1, offset: Math.sin(phase) * .55, stretch: Math.abs(Math.cos(phase)) * .7, heldLevel: .58};
}

type GlowProps = {level: number; processing: boolean; radius: number};

export function MioVoiceGlow({level, processing, radius}: GlowProps) {
  const enabled = useSyncExternalStore(subscribe, motionAllowed, serverSnapshot);
  const {resolvedTheme} = useTheme();
  if (!enabled) return null;
  // Reuse MioVoiceSession's meter. This layer never requests microphone access.
  return <Suspense fallback={null}>
    <VoiceBeam aria-hidden="true" level={processing ? 0 : level}
      motion={processing ? thinkingMotion : undefined}
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      colors={blues} bandColors={band} staticColors borderRadius={radius}
      attack={.12} release={.4} idle={.16}
      style={{position:'absolute', inset:0, borderRadius:'inherit', pointerEvents:'none', zIndex:-1}}>
      {null}
    </VoiceBeam>
  </Suspense>;
}
