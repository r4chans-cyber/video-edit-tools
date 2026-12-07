import {AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Video} from '@remotion/media';
import {loadFont} from '@remotion/google-fonts/Anton';
import {loadFont as loadBangers} from '@remotion/google-fonts/Bangers';
import {Caption, type Cap, type LateNote} from './Caption';
import {ArtText, Barrel} from './Art';
import {Doorway} from './Doorway';
import data from './shorts.json';

const {fontFamily} = loadFont('normal', {weights: ['400'], subsets: ['latin']});
const bangers = loadBangers('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
export type ShortData = {video: string; duration: number; premise: string[]; captions: Cap[]; door?: [number, number, number, number]; tally?: [number, 'b' | 'c'][]; reveal?: number; weave?: [number, number]; loop?: number; notes?: LateNote[]; fast?: [number, number][]; pin?: {a: number; b: number; x: number; y: number; text: string}; say?: {a: number; b: number; x: number; y: number; text: string; style?: string}};
export const SHORTS = data as unknown as Record<string, ShortData>;

// What the YouTube app covers on a 1080x1920 Short, measured from phone screenshots: the top 100 px, x > 930 from y 950 down
// (like, comment, share), and the channel name and title from y 1610 down for viewers, but from y 1385 down for the channel owner
// (extra Promote and Share rows). The sides lose about 27 px. Captions end at y 1320 and the small note under them at y 1375, clear of both.
const CAPTION_BOTTOM = 600;
const CAPTION_WIDTH = 750;

// The premise stays up the whole time: people who swipe in must get the joke at once.
const Premise = ({lines, reveal, still}: {lines: string[]; reveal?: number; still?: boolean}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  // already on screen at frame 0, only settles, so the loop point does not blink
  const s = still ? 1 : interpolate(frame / fps, [0, 0.18], [1.05, 1], {extrapolateRight: 'clamp'});
  // reveal: until then only the first line shows, sitting in the middle of the space
  const r = reveal === undefined ? 1 : interpolate(frame / fps, [reveal, reveal + 0.12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-start', paddingTop: lines.length > 1 ? 134 : 160}}>
      <div
        style={{
          fontFamily, fontSize: lines.length > 1 ? 80 : 118, lineHeight: 1.16, color: 'white', textAlign: 'center', transform: `scale(${s})`,
          WebkitTextStroke: '14px rgba(0,0,0,0.92)', paintOrder: 'stroke fill',
        }}
      >
        {lines.map((l, n) => (
          <div key={l} style={reveal === undefined ? undefined : n ? {opacity: r, transform: `scale(${1.7 - 0.7 * r})`} : {transform: `translateY(${(1 - r) * 46}px) scale(${1.2 - 0.2 * r})`}}>
            {l.split(' ').map((w, i) => {
              const [t, art] = w.split('^');
              return (
                <span key={i}>
                  {i ? ' ' : ''}
                  {art === 'b' ? <><ArtText text={t} kind="barrel" /> <Barrel h="1.1em" /></> : null}
                  {art === 'l' ? <span style={{display: 'inline-block', transform: 'rotate(7deg) skewX(-10deg)', margin: '0 10px 0 4px'}}>{t}</span> : null}
                  {art ? null : t}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// the monster dodges: his word swerves right, then left across the picture with him, leaving afterimages
const Weave = ({from, to}: {from: number; to: number}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  if (t < from || t > to + 0.45) return null;
  const at = (u: number) => {
    const p = Math.min(Math.max((u - from) / (to - from), 0), 1);
    return {x: interpolate(p, [0, 0.3, 1], [430, 660, 300], {easing: (v) => v * v * (3 - 2 * v)}), lean: interpolate(p, [0, 0.15, 0.3, 0.65, 1], [0, 14, 0, -18, -4])};
  };
  const out = interpolate(t, [to + 0.2, to + 0.45], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const up = interpolate(t, [from, from + 0.06], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <>
      {[4, 3, 2, 1, 0].map((g) => {
        const {x, lean} = at(t - g * 0.05);
        return (
          <div
            key={g}
            style={{
              position: 'absolute', left: x, top: 560, transform: `translateX(-50%) skewX(${lean}deg) rotate(${lean * 0.35}deg)`, opacity: up * out * (g ? 0.34 - g * 0.06 : 1),
              fontFamily: bangers, fontSize: 118, letterSpacing: 5, color: g ? '#b9a3e0' : '#e4d8ff', WebkitTextStroke: g ? undefined : '13px rgba(0,0,0,0.88)', paintOrder: 'stroke fill', whiteSpace: 'nowrap',
            }}
          >
            weave
          </div>
        );
      })}
    </>
  );
};

const Crate = ({h}: {h: number}) => (
  <svg viewBox="0 0 80 80" style={{height: h, width: 'auto'}}>
    <rect x="5" y="5" width="70" height="70" fill="#a8743d" stroke="#0b0704" strokeWidth="7" />
    <path d="M14 66L66 14" stroke="#7a4d22" strokeWidth="11" />
    <rect x="12" y="12" width="56" height="56" fill="none" stroke="#c99256" strokeWidth="9" />
  </svg>
);

// running gag: every thrown thing joins a small row at the top of the picture
const Tally = ({items}: {items: [number, 'b' | 'c'][]}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const up = interpolate(t, [items[0][0], items[0][0] + 0.2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', top: 352, left: 0, right: 0, opacity: up, textAlign: 'center', filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.8))'}}>
      <div style={{fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 36, color: 'white', WebkitTextStroke: '7px rgba(0,0,0,0.88)', paintOrder: 'stroke fill'}}>[furniture wasted]</div>
      <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, height: 76, marginTop: 8}}>
        {items.filter(([s]) => t >= s).map(([s, kind], i) => (
          <div key={i} style={{display: 'flex', transform: `scale(${interpolate(t - s, [0, 0.1, 0.22], [0.4, 1.15, 1], {extrapolateRight: 'clamp'})})`}}>
            {kind === 'b' ? <div style={{height: 64, display: 'flex'}}><Barrel h="64px" bare /></div> : <Crate h={54} />}
          </div>
        ))}
      </div>
    </div>
  );
};

// a lone editor's note in a silent beat (no line under it): same look as the notes on captions
const LoneNote = ({n, k}: {n: LateNote; k: number}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const opacity = interpolate(t, [n.a, n.a + 0.2, n.b - 0.3, n.b], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: CAPTION_BOTTOM}}>
      <div style={{maxWidth: CAPTION_WIDTH, textAlign: 'center', fontFamily: 'Georgia, serif', fontSize: 24 * k, fontStyle: 'italic', letterSpacing: 0.6 * k, color: 'white',
        WebkitTextStroke: `${4.5 * k}px rgba(0,0,0,0.88)`, paintOrder: 'stroke fill', opacity}}>[{n.text}]</div>
    </AbsoluteFill>
  );
};

// sped-up roaming gets the same small "x2" as the full video: top right of the picture, above the like button column
const Fast = () => (
  <AbsoluteFill style={{alignItems: 'flex-end', justifyContent: 'flex-start', paddingTop: 360, paddingRight: 70}}>
    <div style={{fontFamily, fontSize: 64, color: 'white', opacity: 0.85, WebkitTextStroke: '10px rgba(0,0,0,0.9)', paintOrder: 'stroke fill'}}>x2</div>
  </AbsoluteFill>
);

// a small note pinned on a thing in the picture (the study's "pin a note to the thing"): pops in, sits still, fades
const Pin = ({p, k}: {p: NonNullable<ShortData['pin']>; k: number}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  if (t < p.a || t > p.b) return null;
  const s = interpolate(t - p.a, [0, 0.07, 0.15], [0.6, 1.15, 1], {extrapolateRight: 'clamp'});
  const o = interpolate(t, [p.b - 0.25, p.b], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: p.x, top: p.y, transform: `translate(-50%, -100%) scale(${s})`, transformOrigin: '50% 100%', opacity: o, textAlign: 'center', whiteSpace: 'nowrap',
      fontFamily: 'Georgia, serif', fontSize: 24 * k, fontStyle: 'italic', letterSpacing: 0.6 * k, color: 'white', WebkitTextStroke: `${4.5 * k}px rgba(0,0,0,0.88)`, paintOrder: 'stroke fill'}}>
      [{p.text}]
    </div>
  );
};

import {loadFont as loadCreep} from '@remotion/google-fonts/Creepster';
const creep = loadCreep('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;

// the thing in the picture answers (Part 8: Barrel-san's "always."): soft pop, warm wood colour, no brackets, so it reads as the barrel and not the editor
const Say = ({p}: {p: NonNullable<ShortData['say']>}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  if (t < p.a || t > p.b) return null;
  const s = interpolate(t - p.a, [0, 0.1, 0.22], [0.7, 1.08, 1], {extrapolateRight: 'clamp'});
  const o = interpolate(t, [p.a, p.a + 0.08, p.b - 0.25, p.b], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: p.x, top: p.y, transform: `translate(-50%, -100%) scale(${s})`, transformOrigin: '50% 100%', opacity: o, whiteSpace: 'nowrap',
      ...(p.style === 'danny' ? {fontFamily: creep, fontSize: 100, letterSpacing: 2, color: '#d6332a', WebkitTextStroke: '13px #0b0000'}
        : {fontFamily: 'Georgia, serif', fontSize: 66, fontStyle: 'italic', letterSpacing: 1, color: '#f0c987', WebkitTextStroke: '9px #2a1606'}), paintOrder: 'stroke fill',
      filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.7))'}}>
      {p.text}
    </div>
  );
};

export const Short = ({id}: {id: string}) => {
  const {fps} = useVideoConfig();
  const d = SHORTS[id];
  const f = (s: number) => Math.round(s * fps);
  // editor's notes come in after the sentence, like in the full video (caplib tagAt), and stay up over the next line
  const late: LateNote[] = d.captions.flatMap((c) => (c.tagAt ? [{text: c.tag!, a: c.tagAt, b: c.tagAt + (c.tagDur ?? 2.2)}] : []));
  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <Video src={staticFile(d.video)} />
      <Premise lines={d.premise} reveal={d.reveal} still={Boolean(d.loop)} />
      {d.weave ? <Weave from={d.weave[0]} to={d.weave[1]} /> : null}
      {d.tally ? <Tally items={d.tally} /> : null}
      {d.door ? (
        <Sequence from={f(d.door[0])} durationInFrames={f(d.door[3]) - f(d.door[0])}>
          <Doorway danny={d.door[1] - d.door[0]} closer={d.door[2] - d.door[0]} end={d.door[3] - d.door[0]} bottom={CAPTION_BOTTOM + 215} />
        </Sequence>
      ) : null}
      {(d.fast ?? []).map(([a, b], i) => (
        <Sequence key={'x' + i} from={f(a)} durationInFrames={f(b) - f(a)}>
          <Fast />
        </Sequence>
      ))}
      {d.captions.map((c, i) => (
        <Sequence key={i} from={f(c.start)} durationInFrames={Math.max(1, f(c.end) - f(c.start))}>
          <Caption cap={c} k={1.8} bottom={CAPTION_BOTTOM} maxWidth={CAPTION_WIDTH} calm={0.5} stroke={5.5}
            notes={late.filter((w) => w.a < c.end && w.b > c.start)} />
        </Sequence>
      ))}
      {(d.notes ?? []).map((n, i) => <LoneNote key={'n' + i} n={n} k={1.8} />)}
      {d.pin ? <Pin p={d.pin} k={1.8} /> : null}
      {d.say ? <Say p={d.say} /> : null}
    </AbsoluteFill>
  );
};
