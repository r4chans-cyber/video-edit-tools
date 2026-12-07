import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';
import {Caption, type Cap, type LateNote} from './Caption';
import {FlashWarning, WARN_SECONDS} from './FlashWarning';
import {Goal} from './Goal';
import {Note, type NoteData} from './Note';
import {Sound} from './Sound';
import data from './episode.json';

// The episode's graphics without the game behind them, so only the small area that changes is rendered.
// ffmpeg lays them over the 60 fps gameplay (tools\compose_full.py).
export const STRIP = {w: 1500, h: 400, x: 210, y: 680};
export const TOP_H = 380;
type Data = {duration: number; captions: Cap[]; notes: NoteData[]; flashes?: number[]; fast?: [number, number][]};
const d = data as unknown as Data;
const late: LateNote[] = d.captions.flatMap((c) => (c.tagAt ? [{text: c.tag!, a: c.tagAt, b: c.tagAt + (c.tagDur ?? 2.2)}] : []));

export const Strip = () => {
  const {fps} = useVideoConfig();
  const f = (s: number) => Math.round(s * fps);
  return (
    <AbsoluteFill>
      {d.captions.map((c, i) => (
        <Sequence key={i} from={f(c.start)} durationInFrames={Math.max(1, f(c.end) - f(c.start))}>
          <Caption cap={c} notes={late.filter((w) => w.a < c.end && w.b > c.start)} flashes={d.flashes} />
        </Sequence>
      ))}
      <Fast />
    </AbsoluteFill>
  );
};

// One warning, then every note, back to back on one short reel.
const reel = d.notes.reduce<{n: NoteData; at: number}[]>((a, n) => {
  const p = a[a.length - 1];
  return [...a, {n, at: p ? p.at + p.n.dur : WARN_SECONDS}];
}, []);
export const TOP_SECONDS = reel.length ? reel[reel.length - 1].at + reel[reel.length - 1].n.dur : WARN_SECONDS;

export const Top = () => {
  const {fps} = useVideoConfig();
  const f = (s: number) => Math.round(s * fps);
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={f(WARN_SECONDS)}>
        <FlashWarning />
      </Sequence>
      {reel.map(({n, at}) => (
        <Sequence key={n.t} from={f(at)} durationInFrames={f(n.dur)}>
          {n.sound ? <Sound note={n} /> : n.goal ? <Goal note={n} /> : <Note note={n} />}
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

// small "x2" at the right side while the footage plays sped up, so viewers know it is fast-forwarded (user, 2026-12-06)
const anton = loadFont('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const Fast = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const win = (d.fast ?? []).find(([a, b]) => t >= a - 0.2 && t <= b + 0.2);
  if (!win) return null;
  const [a, b] = win;
  const o = interpolate(t, [a, a + 0.2, b - 0.2, b], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', right: 26, bottom: 96, fontFamily: anton, fontSize: 34, letterSpacing: 1, color: '#e9e2cf', opacity: o * 0.9,
      WebkitTextStroke: '6px rgba(0,0,0,0.85)', paintOrder: 'stroke fill', display: 'flex', alignItems: 'center', gap: 6}}>
      <span style={{fontSize: 22, letterSpacing: -4, transform: `translateX(${(t * 6) % 4}px)`}}>▶▶</span>x2
    </div>
  );
};
