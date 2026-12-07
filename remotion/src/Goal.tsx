import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';
import type {NoteData} from './Note';

const {fontFamily} = loadFont('normal', {weights: ['400'], subsets: ['latin']});
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Objective card, top left: slides in with a small dip, overshoots, settles; the box gets ticked if `done`.
export const Goal = ({note}: {note: NoteData}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const out = note.dur - 0.35;
  const x =
    t < out
      ? interpolate(t, [0, 0.12, 0.42, 0.6], [-70, -82, 10, 0], {...clamp, easing: Easing.out(Easing.cubic)})
      : interpolate(t, [out, note.dur], [0, -50], {...clamp, easing: Easing.in(Easing.cubic)});
  const o = interpolate(t, [0, 0.18, out, note.dur], [0, 1, 1, 0], clamp);
  const tick = interpolate(t, [0.9, 1.15], [0, 1], {...clamp, easing: Easing.out(Easing.back(2))});
  const stroke = {WebkitTextStroke: '6px rgba(0,0,0,0.85)', paintOrder: 'stroke fill'} as const;
  return (
    <AbsoluteFill style={{padding: '64px 72px'}}>
      <div style={{opacity: o, transform: `translateX(${x}px)`, fontFamily, letterSpacing: 1, lineHeight: 1.15}}>
        <div style={{fontSize: 30, letterSpacing: 4, color: '#f0b54a', ...stroke}}>{note.text}</div>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, fontSize: 46, color: '#e9e2cf', ...stroke}}>
          <div
            style={{
              width: 30,
              height: 30,
              border: '3px solid #e9e2cf',
              boxShadow: '0 0 0 3px rgba(0,0,0,0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f0b54a',
              fontSize: 30,
            }}
          >
            {note.done ? <span style={{transform: `scale(${tick})`}}>✓</span> : null}
          </div>
          {note.big}
        </div>
      </div>
    </AbsoluteFill>
  );
};
