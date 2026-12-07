import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/SpecialElite';
import {loadFont as loadAnton} from '@remotion/google-fonts/Anton';
import type {NoteData} from './Note';

const {fontFamily} = loadFont('normal', {weights: ['400'], subsets: ['latin']});
const anton = loadAnton('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const GREEN = '#a6e3a1';

// A sound that is NOT the player (the game's screams, crying, a roar): left side of the screen, pale green,
// so it can never be read as the player's own voice (user, 2026-12-05).
// word: the sound spelled out ("AAAAHHH!") - it IS the sound, so it tilts and grows with the real loudness (env, dB every 0.1 s).
// text: a plain description ("(Danny noises)") - stays still; Danny's breathes slowly with a faint shiver (user, 2026-12-06).
export const Sound = ({note}: {note: NoteData}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const o = interpolate(t, [0, 0.25, note.dur - 0.4, note.dur], [0, 1, 1, 0], clamp);
  const x = interpolate(t, [0, 0.35], [-18, 0], clamp);
  const env = note.env ?? [];
  const db = env.length ? env[Math.min(env.length - 1, Math.floor(t * 10))] : -60;
  const lo = env.length ? Math.min(...env) : -60;
  const hi = env.length ? Math.max(...env) : -30;
  const loud = interpolate(db, [lo, Math.max(hi, lo + 6)], [0, 1], clamp);
  const danny = /danny/i.test(note.text) && !note.word;
  const breath = danny ? Math.sin(t * 2.3) : 0;
  const grow = interpolate(t, [0, Math.max(0.6, note.dur * 0.8)], [0, 1], {...clamp, easing: (v) => 1 - Math.pow(1 - v, 2)});
  const shiver = danny ? (random(`d-${Math.floor(t * 20)}`) - 0.5) * 1.2 : 0;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'flex-start', padding: '0 0 60px 64px'}}>
      <div style={{opacity: o * 0.95, transform: `translate(${x}px, 0)`, WebkitTextStroke: '5px rgba(0,0,0,0.85)', paintOrder: 'stroke fill', maxWidth: 640}}>
        {note.word ? (
          <div
            style={{
              fontFamily: anton,
              fontSize: 30 + loud * 34,
              letterSpacing: 1 + loud * 4,
              color: GREEN,
              lineHeight: 1.1,
              transformOrigin: '0% 100%',
              transform: `skewX(-14deg) rotate(${-3 - loud * 3}deg) translate(${Math.sin(t * 38) * loud * 2.5}px, 0)`,
            }}
          >
            {note.word}
          </div>
        ) : null}
        {note.word ? (
          <div style={{fontFamily, fontStyle: 'italic', fontSize: 22, color: GREEN, lineHeight: 1.25}}>{note.text}</div>
        ) : (
          // plain sound text (user, 2026-12-06 Part 8): no brackets, no bar; slanted, starts small and grows big
          <div
            style={{
              fontFamily: anton,
              fontSize: 26 + grow * 40,
              letterSpacing: 1 + grow * 3,
              color: GREEN,
              lineHeight: 1.1,
              whiteSpace: 'nowrap',
              transformOrigin: '0% 100%',
              transform: `skewX(-14deg) rotate(${-4 - grow * 4}deg) translate(${shiver}px, 0)`,
            }}
          >
            {note.text.replace(/[()]/g, '')}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
