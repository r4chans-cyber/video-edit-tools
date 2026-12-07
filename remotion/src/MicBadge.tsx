import {AbsoluteFill} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';

const {fontFamily} = loadFont('normal', {weights: ['400'], subsets: ['latin']});

// Stays on screen for the whole episode when the mic is acting up (user, 2026-12-06: "the permanent my mic is broken at the top").
// Small, top right, above where the other notes (OIL LEFT, ...) appear, in the user's own words. compose_full.py lays it over.
export const MIC_TEXT = "my mic's kinda broken";
export const CAP_TEXT = "so the captions may be a little off, sorry!";
export const MicBadge = () => (
  <AbsoluteFill style={{alignItems: 'flex-end', padding: '12px 72px 0 0'}}>
    <div
      style={{
        fontFamily,
        fontSize: 25,
        letterSpacing: 0.8,
        color: '#e9e2cf',
        opacity: 0.85,
        WebkitTextStroke: '5px rgba(0,0,0,0.85)',
        paintOrder: 'stroke fill',
        display: 'flex',
        alignItems: 'center',
        gap: 9,
      }}
    >
      <svg width="16" height="24" viewBox="0 0 16 24" style={{overflow: 'visible'}}>
        <rect x="4" y="1" width="8" height="13" rx="4" fill="#e9e2cf" stroke="#000" strokeWidth="1.5" />
        <path d="M1.5 10 a6.5 6.5 0 0 0 13 0 M8 16.5 v5 M4.5 22 h7" fill="none" stroke="#e9e2cf" strokeWidth="2" strokeLinecap="round" />
        <path d="M-1 22 L17 2" stroke="#ff5a4a" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {MIC_TEXT}
    </div>
    <div
      style={{
        fontFamily, fontSize: 19, letterSpacing: 0.6, color: '#d8d2c2', opacity: 0.8, marginTop: 1,
        WebkitTextStroke: '4px rgba(0,0,0,0.85)', paintOrder: 'stroke fill', display: 'flex', alignItems: 'center', gap: 6,
      }}
    >
      {CAP_TEXT}
      <svg width="17" height="17" viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="8.5" fill="#f2d36b" stroke="#000" strokeWidth="1.6" />
        <circle cx="7" cy="8" r="1.3" fill="#000" />
        <circle cx="13" cy="8" r="1.3" fill="#000" />
        <path d="M6.3 14.6 Q10 11.2 13.7 14.6" fill="none" stroke="#000" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  </AbsoluteFill>
);
