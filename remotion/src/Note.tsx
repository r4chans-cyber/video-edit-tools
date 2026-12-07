import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';

const {fontFamily} = loadFont('normal', {weights: ['400'], subsets: ['latin']});
export type NoteData = {t: number; dur: number; text: string; countTo?: number; big?: string; goal?: boolean; done?: boolean; sound?: boolean; word?: string; env?: number[]};

// Rare side comment from the editor, small and out of the way in the top right corner.
export const Note = ({note}: {note: NoteData}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const o = interpolate(t, [0, 0.2, note.dur - 0.3, note.dur], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const n = note.countTo
    ? Math.round(
        interpolate(t, [0.3, 1.5], [0, note.countTo], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.in(Easing.cubic),
        }),
      ).toLocaleString('en-US')
    : note.big ?? null;
  return (
    <AbsoluteFill style={{alignItems: 'flex-end', padding: '86px 72px'}}>
      <div
        style={{
          fontFamily,
          fontSize: 34,
          letterSpacing: 1,
          color: '#e9e2cf',
          textAlign: 'right',
          lineHeight: 1.2,
          opacity: o,
          WebkitTextStroke: '6px rgba(0,0,0,0.85)',
          paintOrder: 'stroke fill',
        }}
      >
        {note.text}
        {n ? <div style={{color: '#ff5a4a', fontSize: 46, fontVariantNumeric: 'tabular-nums'}}>{n}</div> : null}
      </div>
    </AbsoluteFill>
  );
};
