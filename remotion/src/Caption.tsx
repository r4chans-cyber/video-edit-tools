import type {CSSProperties, ReactNode} from 'react';
import {AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadAnton} from '@remotion/google-fonts/Anton';
import {loadFont as loadBangers} from '@remotion/google-fonts/Bangers';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadElite} from '@remotion/google-fonts/SpecialElite';
import {loadFont as loadCreep} from '@remotion/google-fonts/Creepster';
import {loadFont as loadMarker} from '@remotion/google-fonts/PermanentMarker';
import {ArtText, Barrel, Pie} from './Art';

const anton = loadAnton('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const bangers = loadBangers('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const cinzel = loadCinzel('normal', {weights: ['700'], subsets: ['latin']}).fontFamily;
const elite = loadElite('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const creep = loadCreep('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const marker = loadMarker('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;

// epic: heroic speeches. read: reading a note aloud. flat: deadpan, says it all by doing nothing.
// bg: a sound that is NOT the player (game screams, crying, roars), always in brackets, pale green so it never reads as the player.
export type Style = 'normal' | 'panic' | 'whisper' | 'joke' | 'epic' | 'read' | 'flat' | 'bg' | 'danny';
export type Fx =
  | 'tremble' // nerves
  | 'dim' // fades as hope does
  | 'sink' // each word settles lower
  | 'sing' // wave with notes
  | 'peek' // words lean out from behind an edge
  | 'punch' // words hit from alternating sides
  | 'swagger' // the line leans back, cocky
  | 'beg' // each word smaller than the last
  | 'run' // skewed, leaving the scene
  | 'tired' // the line droops on one side
  | 'bounce' // happy little hop
  | 'wide' // letters drift apart, holding a breath
  | 'flicker' // like a lantern running dry
  | 'rise' // relief, floats up
  | 'slam' // every word lands heavy
  | 'wobble' // losing the plot
  | 'echo'; // shouting into an empty hall

// word times are seconds relative to the caption start.
// lvl 1-3: scared word that builds. pop: accented word. huh: the editor is confused too.
// ink: literal black / white word. strike: the editor crosses out a lie. long: held vowel. small: muttered.
export type Word = {
  t: string;
  s: number;
  lvl?: number;
  pop?: boolean;
  huh?: boolean;
  ink?: 'black' | 'white';
  strike?: boolean;
  long?: boolean;
  small?: boolean;
  art?: 'barrel' | 'pie' | 'pie2' | 'pie3' | 'dark' | 'tasty1' | 'tasty2' | 'tasty3';
  // small themed effect on one word, only where the word (and how it was said) earns it (user, 2026-12-06)
  wfx?: 'holy' | 'flash' | 'gross' | 'wobble' | 'sparkle' | 'shake' | 'squeeze' | 'creep' | 'squash' | 'speed' | 'glint' | 'rattle' | 'burn' | 'glitch' | 'aside' | 'scared' | 'wide' | 'acid' | 'red' | 'vanish' | 'beat' | 'breathe' | 'wave';
};
export type Cap = {start: number; end: number; style: Style; fx?: Fx; tag?: string; tagAt?: number; tagDur?: number; words: Word[]};

// Plain captions are always white. Colour only comes from a word's own effect (lvl, art, ink).
const LOOK: Record<Style, {font: string; size: number; color: string; accent: string; upper?: boolean; italic?: boolean; space?: number}> = {
  normal: {font: anton, size: 40, color: '#ffffff', accent: '#ffffff'},
  panic: {font: anton, size: 46, color: '#ffffff', accent: '#ffffff', upper: true},
  whisper: {font: anton, size: 35, color: '#ffffff', accent: '#ffffff', italic: true},
  joke: {font: bangers, size: 46, color: '#ffffff', accent: '#ffffff'},
  epic: {font: cinzel, size: 41, color: '#ffffff', accent: '#ffffff', space: 1.5},
  read: {font: elite, size: 35, color: '#ffffff', accent: '#ffffff', space: 0},
  flat: {font: 'Georgia, serif', size: 36, color: '#ffffff', accent: '#ffffff', space: 0},
  bg: {font: elite, size: 31, color: '#a6e3a1', accent: '#a6e3a1', italic: true, space: 0},
  // danny: the monster talking (user, 2026-12-06: its own subtitle, not the player's or the editor's)
  danny: {font: creep, size: 48, color: '#d6332a', accent: '#d6332a', space: 1},
};

const LEVEL = [
  {scale: 1, color: '', shake: 0, tilt: 0},
  {scale: 1.08, color: '#ffe9bf', shake: 0.5, tilt: 0},
  {scale: 1.25, color: '#ffb56b', shake: 1.0, tilt: 1},
  {scale: 1.55, color: '#ff6a5a', shake: 1.8, tilt: -1.5},
];

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const TASTY = {tasty1: ['#ffe9c4', 1.04], tasty2: ['#ffcf85', 1.12], tasty3: ['#ff9d3c', 1.25]} as const;

// calm: 1 = full movement, 0.5 = half of it
// an editor's note shown from a to b (episode seconds), above whichever line is on screen then
export type LateNote = {text: string; a: number; b: number};
type Props = {cap: Cap; k?: number; bottom?: number; maxWidth?: number; calm?: number; stroke?: number; notes?: LateNote[]; flashes?: number[]};

// k scales everything: 1 for the 16:9 episode, about 2 for a Short.
// notes given (episode): above-line tags come from them, after the sentence. Not given (Shorts): the line's own tag, at once.
// flashbang moments (episode seconds): the screen goes white, so the text turns dark with a light edge (user, 2026-12-06)
const brightAt = (now: number, flashes: number[]) =>
  Math.max(0, ...flashes.map((f) => interpolate(now, [f - 0.15, f + 0.12, f + 1.7, f + 2.7], [0, 1, 1, 0], clamp)));
const mix = (a: number[], b: number[], g: number, al = 1) => `rgba(${a.map((c, i) => Math.round(c + (b[i] - c) * g)).join(',')},${al})`;

export const Caption = ({cap, k = 1, bottom = 104, maxWidth = 1180, calm = 1, stroke = 7, notes, flashes = []}: Props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const look = LOOK[cap.style];
  const t = frame / fps;
  const n = cap.words.length;
  const last = cap.words[n - 1].s;
  const fx = cap.fx;
  // new random offset 15 times a second, so a shake reads as nerves and not as blur
  const jit = (seed: string, amp: number) => (random(`${seed}-${Math.floor(t * 15)}`) - 0.5) * 2 * amp * k * calm;
  const br = brightAt(cap.start + t, flashes);

  let lineOpacity = 1;
  const line: string[] = [];
  let spacing = look.space ?? 0.6;
  if (fx === 'dim') lineOpacity = interpolate(t, [last * 0.4, last + 0.7], [1, 0.3], clamp);
  if (fx === 'flicker') lineOpacity = random(`f-${Math.floor(t * 12)}`) > 0.8 ? 0.45 : 1 - random(`g-${Math.floor(t * 12)}`) * 0.12;
  if (fx === 'wide') spacing += interpolate(t, [0, last + 1], [0, 7], clamp);
  if (fx === 'swagger') line.push(`skewX(${interpolate(t, [0, 0.35], [0, -9], clamp)}deg)`, `rotate(${interpolate(t, [0, 0.5], [0, -1.6], clamp)}deg)`);
  if (fx === 'run') line.push(`translateX(${interpolate(t, [0, last + 0.6], [-40, 60], clamp) * k * calm}px)`, `skewX(${-13 * calm}deg)`);
  if (fx === 'tired') line.push(`translateY(${interpolate(t, [0.2, last + 0.8], [0, 8], clamp) * k}px)`, `rotate(${interpolate(t, [0.2, last + 0.8], [0, 2.4], clamp)}deg)`);

  const nameAt = cap.words.find((w) => w.t === 'name')?.s ?? 1e6; // "a barrel with your name on it"
  const note = <span style={{fontFamily: 'Segoe UI Symbol', fontSize: '0.8em', color: look.accent}}> ♪ </span>;

  const word = (w: Word, i: number): ReactNode => {
    const since = t - w.s;
    const lv = LEVEL[w.lvl ?? 0];
    const style: CSSProperties = {
      display: 'inline-block',
      whiteSpace: 'pre',
      opacity: interpolate(since, [-0.06, 0.05], [0, 1], clamp),
    };
    let x = 0;
    let y = 0;
    let rot = 0;
    let scale = 1;
    let extra = '';
    const startFrame = Math.round((w.s - 0.04) * fps);
    const soft = spring({frame: frame - startFrame, fps, config: {damping: 14, stiffness: 180, mass: 0.6}});
    const u = (to: number[]) => interpolate(soft, [0, 1], to);

    if (w.lvl) {
      style.fontSize = look.size * k * (1 + (lv.scale - 1) * (0.4 + 0.6 * calm));
      style.lineHeight = 1.05;
      style.color = lv.color;
      style.margin = `0 ${(2 + w.lvl * 2) * k}px`;
      scale = u([1.14, 1]);
      // hits hard on the voice, then keeps trembling
      const amp = lv.shake * interpolate(since, [0, 0.5], [1.6, 0.7], clamp);
      x = jit(`x${i}`, amp);
      y = jit(`y${i}`, amp);
      rot = lv.tilt + jit(`r${i}`, w.lvl * 0.4) / k;
    } else if (w.pop) {
      style.color = look.accent;
      style.margin = `0 ${5 * k}px`;
      scale = u([0.85, 1.06]);
    } else if (cap.style === 'panic' && since < 0.35) {
      x = jit(`p${i}`, 1.6);
    }
    if (w.ink === 'black') {
      style.color = '#0b0b0b';
      style.WebkitTextStrokeColor = '#f4f4f4';
    } else if (w.ink === 'white') {
      style.color = '#ffffff';
    }
    if (w.ink) {
      style.margin = `0 ${11 * k}px`;
      scale = u([1.3, 1.12]);
    }
    if (w.art === 'dark') {
      // the light leaves the word, only the edge is left
      const g = interpolate(since, [0.15, 0.75], [0, 1], clamp);
      style.color = `rgb(${[255, 255, 255].map((c) => Math.round(c + (12 - c) * g)).join(',')})`;
      style.WebkitTextStrokeColor = `rgba(${Math.round(110 * g)},${Math.round(110 * g)},${Math.round(118 * g)},0.9)`;
    } else if (w.art && w.art in TASTY) {
      const [c, sc] = TASTY[w.art as keyof typeof TASTY];
      style.color = c;
      style.fontSize = look.size * k * sc;
    }
    if (w.small) {
      style.fontSize = look.size * k * 0.72;
      style.opacity = (style.opacity as number) * 0.85;
    }
    if (w.long) {
      const g = interpolate(since, [0, 0.7], [0, 1], clamp);
      style.letterSpacing = `${(0.6 + g * 6) * k}px`;
      y -= g * 2 * k;
    }
    if (w.huh || w.strike) style.position = 'relative';
    if (w.huh) {
      style.marginRight = 20 * k;
      rot = -1;
    }

    let deco: ReactNode = null;
    const at = (seed: string, p: CSSProperties) => <span key={seed} style={{position: 'absolute', pointerEvents: 'none', ...p}} />;
    if (w.wfx) style.position = 'relative';
    switch (w.wfx) {
      case 'holy': {
        // soft golden glow, a halo settles above, the word floats up a little
        const g = interpolate(since, [0, 0.6], [0, 1], clamp);
        const pulse = 0.75 + 0.25 * Math.sin(t * 3);
        style.color = '#fff4cf';
        style.textShadow = `0 0 ${12 * k * pulse}px rgba(255,214,120,${0.9 * g}), 0 0 ${28 * k}px rgba(255,196,80,${0.5 * g})`;
        y -= g * 5 * k + Math.sin(t * 2) * 1.5 * k;
        deco = at('halo', {
          left: '22%', width: '56%', top: '-0.28em', height: '0.2em', borderRadius: '50%',
          border: `${3 * k}px solid rgba(255,226,140,${0.95 * g})`, boxShadow: `0 0 ${10 * k}px rgba(255,210,110,${0.8 * g})`,
          transform: `translateY(${interpolate(since, [0, 0.6], [-10, 0], clamp) * k}px)`,
        });
        break;
      }
      case 'flash': {
        // the word goes off like the flashbang it describes
        const a = interpolate(since, [0, 0.12, 0.7], [0, 1, 0], clamp);
        style.textShadow = `0 0 ${18 * k}px rgba(255,255,255,${a}), 0 0 ${40 * k}px rgba(255,255,240,${a * 0.8})`;
        scale *= 1 + a * 0.05;
        style.marginLeft = 16 * k;
        style.marginRight = 4 * k;
        break;
      }
      case 'gross': {
        // sickly green and a queasy sway; a drawn-out EUGHHH also stretches
        style.color = '#c2df74';
        rot += Math.sin(t * 5 + i) * 2.4 * calm;
        y += Math.sin(t * 3.4 + i * 2) * 2 * k * calm;
        if (/^e?ugh/i.test(w.t)) style.letterSpacing = `${(0.6 + interpolate(since, [0, 0.8], [0, 5], clamp)) * k}px`;
        break;
      }
      case 'wobble':
        rot += Math.sin(t * 2.6 + i * 1.7) * 3.5 * calm;
        y += Math.cos(t * 2.1 + i) * 3 * k * calm;
        break;
      case 'sparkle': {
        style.color = '#ffe596';
        const spots = [[-6, -22], [92, -30], [104, 40], [40, -40]];
        deco = spots.map(([l, tp], j) => {
          const tw = Math.max(0, Math.sin(t * 5 + j * 1.9)) * interpolate(since, [0.05, 0.3], [0, 1], clamp);
          return (
            <span key={j} style={{position: 'absolute', left: `${l}%`, top: `${tp}%`, fontFamily: 'Segoe UI Symbol', fontSize: '0.42em', color: '#fff6c8',
              opacity: tw, transform: `scale(${0.6 + tw * 0.6}) rotate(${t * 60}deg)`, WebkitTextStroke: '0px', textShadow: `0 0 ${6 * k}px #ffe08a`}}>✦</span>
          );
        });
        break;
      }
      case 'shake': {
        const a = interpolate(since, [0, 0.6], [3.5, 0], clamp);
        x += jit(`sh${i}`, a);
        y += jit(`sv${i}`, a);
        break;
      }
      case 'squeeze': {
        // straining against something heavy
        const g = since > 0 && since < 1.4 ? Math.abs(Math.sin(since * 7)) : 0;
        extra += ` scale(${1 - 0.14 * g}, ${1 + 0.07 * g})`;
        style.color = '#ffd9c9';
        break;
      }
      case 'creep':
        // letters crawl, unsettled
        extra += ` skewX(${Math.sin(t * 1.7 + i) * 9 * calm}deg)`;
        x += Math.sin(t * 1.3 + i * 2) * 3 * k * calm;
        style.color = '#ddd6f0';
        break;
      case 'squash':
        style.transformOrigin = '50% 85%';
        extra += ` scale(1, ${interpolate(since, [0.1, 0.35], [1, 0.62], clamp)})`;
        break;
      case 'speed': {
        // rushes in with trailing lines
        x += interpolate(since, [0, 0.22], [-18, 0], clamp) * k;
        style.marginLeft = 8 * k;
        extra += ' skewX(-12deg)';
        const a = interpolate(since, [0, 0.9], [0.45, 0.18], clamp);
        style.textShadow = `${-9 * k}px 0 0 rgba(255,255,255,${a}), ${-18 * k}px 0 0 rgba(255,255,255,${a * 0.5}), 0 3px 10px rgba(0,0,0,0.55)`;
        break;
      }
      case 'glint': {
        const g = interpolate(since, [0.12, 0.3, 0.55], [0, 1, 0], clamp);
        style.color = '#eef5ff';
        deco = (
          <span style={{position: 'absolute', right: '-0.2em', top: '-0.35em', fontFamily: 'Segoe UI Symbol', fontSize: '0.7em', color: '#ffffff',
            WebkitTextStroke: '0px', opacity: g, transform: `scale(${0.3 + g}) rotate(${since * 200}deg)`, textShadow: `0 0 ${8 * k}px #ffffff`}}>✦</span>
        );
        break;
      }
      case 'rattle':
        // shakes like a stuck door
        if (since > 0 && since < 1.6) {
          rot += (random(`rt${i}-${Math.floor(t * 30)}`) - 0.5) * 7 * calm;
          x += jit(`rx${i}`, 1.4);
        }
        break;
      case 'burn': {
        // the word catches fire, then is left charred with a wisp of smoke
        const fire = interpolate(since, [0.15, 0.35, 1.3, 1.7], [0, 1, 1, 0], clamp);
        const char = interpolate(since, [1.2, 1.7], [0, 1], clamp);
        const fl = 0.7 + 0.3 * random(`fl${Math.floor(t * 20)}`);
        const hot = [255, 255, 255].map((c, j) => c + ([255, 150, 50][j] - c) * fire);
        style.color = mix(hot, [70, 58, 52], char);
        style.textShadow = `0 ${-5 * k}px ${10 * k * fl}px rgba(255,120,30,${0.95 * fire}), 0 ${-12 * k}px ${16 * k * fl}px rgba(255,60,0,${0.6 * fire}), 0 0 ${6 * k}px rgba(255,90,20,${0.35 * char})`;
        deco = [0, 1, 2].map((j) => {
          const s2 = since - 1.3 - j * 0.25;
          return (
            <span key={j} style={{position: 'absolute', left: `${25 + j * 22}%`, top: '-10%', width: 14 * k, height: 14 * k, borderRadius: '50%',
              background: 'rgba(190,190,190,0.5)', filter: `blur(${4 * k}px)`, opacity: interpolate(s2, [0, 0.3, 1.6], [0, 0.8, 0], clamp),
              transform: `translate(${Math.sin(s2 * 3 + j) * 6 * k}px, ${-interpolate(s2, [0, 1.6], [0, 46], clamp) * k}px) scale(${1 + s2 * 0.8})`}} />
          );
        });
        break;
      }
      case 'glitch': {
        // the mic dropping out: the word stutters and fades in and out
        const r = random(`gl${i}-${Math.floor(t * 16)}`);
        style.color = '#c9d3e3';
        style.opacity = (style.opacity as number) * (r > 0.72 ? 0.3 : 0.9);
        if (r > 0.86) x += (random(`gx${i}-${Math.floor(t * 16)}`) - 0.5) * 8 * k;
        break;
      }
      case 'aside':
        // a small stage direction before the line: "(scared)"
        style.fontSize = look.size * k * 0.55;
        style.fontFamily = 'Georgia, serif';
        style.fontStyle = 'italic';
        style.textTransform = 'none';
        style.color = '#d6d6d6';
        style.marginRight = 4 * k;
        break;
      case 'scared': {
        // "(scared)" before the scream: small, pale, shivering, leaning away, and it cowers when the scream hits; a sweat drop runs down
        const nxt = cap.words[i + 1]?.s ?? w.s + 0.6;
        const hit = interpolate(t, [nxt - 0.05, nxt + 0.12], [0, 1], clamp);
        style.fontSize = look.size * k * 0.58;
        style.fontFamily = 'Georgia, serif';
        style.fontStyle = 'italic';
        style.textTransform = 'none';
        style.color = '#bcd6ff';
        style.marginRight = 6 * k;
        style.transformOrigin = '100% 100%';
        x += jit(`sc${i}`, 1.1 + hit * 1.6) - hit * 6 * k;
        y += jit(`sd${i}`, 0.8 + hit * 1.2) + hit * 4 * k;
        rot += -7 - hit * 6;
        scale *= 1 - hit * 0.18;
        const drop = ((t - w.s) % 1.1) / 1.1;
        deco = (
          <span style={{position: 'absolute', right: '-0.35em', top: `${-0.1 + drop * 0.9}em`, width: '0.26em', height: '0.36em',
            background: '#9fd0ff', borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%', transform: 'rotate(180deg)',
            opacity: since > 0.1 ? (1 - drop) * 0.9 : 0, boxShadow: `0 0 ${3 * k}px rgba(160,210,255,0.8)`}} />
        );
        break;
      }
      case 'acid': {
        // acid green with a faint glow; drops run off the bottom of the word (Part 8, 2026-12-07)
        style.color = '#b6f25a';
        style.textShadow = `0 0 ${8 * k}px rgba(150,255,60,0.45), 0 3px 10px rgba(0,0,0,0.55)`;
        deco = [0.22, 0.58, 0.82].map((l, j) => {
          const s2 = since - 0.15 - j * 0.35;
          const d = ((s2 % 1.2) + 1.2) % 1.2;
          return (
            <span key={j} style={{position: 'absolute', left: `${l * 100}%`, top: `${80 + d * 55}%`, width: '0.2em', height: '0.3em', background: '#b6f25a',
              borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%', transform: 'rotate(180deg)', opacity: s2 > 0 ? 1 - d / 1.2 : 0,
              boxShadow: `0 0 ${4 * k}px rgba(150,255,60,0.7)`}} />
          );
        });
        break;
      }
      case 'red':
        // the word says a colour: it turns that colour with a little pop
        style.color = '#ff4a3d';
        scale *= 1 + interpolate(since, [0, 0.1, 0.28], [0, 0.16, 0], clamp);
        break;
      case 'vanish': {
        // "disappears": the word drifts up, blurs and fades out
        const v = interpolate(since, [0.3, 1.1], [0, 1], clamp);
        style.opacity = (style.opacity as number ?? 1) * (1 - 0.88 * v);
        style.filter = `blur(${v * 3 * k}px)`;
        style.letterSpacing = `${(0.6 + v * 5) * k}px`;
        y -= v * 10 * k;
        break;
      }
      case 'beat': {
        // drums: the word thumps on a beat
        const b = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.6)), 10);
        scale *= 1 + 0.13 * b * calm;
        style.color = '#ffcf9a';
        break;
      }
      case 'breathe':
        // slow breath in and out
        scale *= 1 + 0.07 * Math.sin(since * 2.4) * calm;
        style.color = '#cfe8ff';
        break;
      case 'wave':
        // waving goodbye
        style.transformOrigin = '50% 100%';
        rot += Math.sin(since * 9) * 12 * interpolate(since, [0, 1.6], [1, 0.25], clamp) * calm;
        style.color = '#ffe3a3';
        break;
      case 'wide':
        style.letterSpacing = `${(0.6 + interpolate(since, [0, 1.2], [0, 7], clamp)) * k}px`;
        break;
    }
    if (br > 0.01) {
      style.color = mix([255, 255, 255], [18, 18, 18], br);
      if (w.wfx === 'burn') style.color = mix([255, 150, 50], [120, 40, 0], br);
    }

    switch (fx) {
      case 'tremble':
        x += jit(`tx${i}`, 0.7);
        y += jit(`ty${i}`, 0.7);
        break;
      case 'sink': {
        // hope leaving: every word settles lower than the one before
        const g = interpolate(since, [0, 0.5], [0, 1], clamp);
        y += g * i * 3 * k;
        rot += g * i * 0.4;
        break;
      }
      case 'sing':
        y += Math.sin(t * 4.2 - i * 0.8) * 4.5 * k * calm;
        rot += Math.sin(t * 4.2 - i * 0.8 + 1) * 1.6 * calm;
        break;
      case 'peek':
        // leans out sideways like the in-game peek, then settles
        x += u([-26, 0]) * k * calm;
        rot += u([-16, 0]) * calm;
        style.transformOrigin = '0% 100%';
        break;
      case 'punch':
        x += u([i % 2 ? 46 : -46, 0]) * k * calm;
        rot += u([i % 2 ? 5 : -5, 0]) * calm;
        break;
      case 'beg':
        style.fontSize = look.size * k * Math.max(0.6, 1.12 - i * (0.5 / Math.max(4, n - 1)));
        break;
      case 'bounce':
        y += -Math.abs(Math.sin(Math.min(since, 0.75) * 8.4)) * interpolate(since, [0, 0.75], [13, 0], clamp) * k;
        break;
      case 'rise':
        y += interpolate(since, [0, 0.45], [12, 0], clamp) * k;
        style.opacity = interpolate(since, [-0.06, 0.3], [0, 1], clamp);
        break;
      case 'slam':
        scale *= interpolate(since, [-0.04, 0.07], [1.7, 1], clamp);
        y += since > 0.07 && since < 0.22 ? jit(`s${i}`, 1.4) : 0;
        break;
      case 'wobble':
        rot += Math.sin(t * 2.6 + i * 1.7) * 3.2;
        y += Math.cos(t * 2.1 + i * 1.3) * 3 * k;
        break;
      case 'echo': {
        const a = interpolate(since, [0, 0.9], [0.45, 0], clamp);
        const d = interpolate(since, [0, 0.9], [4, 26], clamp) * k;
        style.textShadow = `0 ${-d}px 0 rgba(255,255,255,${a * 0.6}), 0 ${-d * 1.8}px 0 rgba(255,255,255,${a * 0.3}), 0 3px 10px rgba(0,0,0,0.55)`;
        break;
      }
      case 'run':
        extra = ` translateX(${u([-30, 0]) * k * calm}px)`;
        break;
    }
    if (cap.style === 'epic' && !w.lvl) {
      scale *= interpolate(since, [0, 0.5], [1.1, 1], clamp);
      style.opacity = interpolate(since, [-0.06, 0.22], [0, 1], clamp);
    }
    style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${scale})${extra}`;

    return (
      <span key={i}>
        <span style={style}>
          {deco}
          {w.art === 'barrel' ? <ArtText text={w.t} kind="barrel" /> : w.art?.startsWith('pie') ? <ArtText text={w.t} kind="pie" /> : w.t}
          {w.art === 'barrel' ? <> <Barrel h="1.7em" tag={interpolate(t, [nameAt, nameAt + 0.12], [0, 1], clamp)} /></> : null}
          {w.art?.startsWith('pie') ? <> <Pie h="1.15em" left={({pie: 1, pie2: 2, pie3: 3} as const)[w.art as 'pie']} /></> : null}
          {w.strike ? (
            <span
              style={{
                position: 'absolute',
                left: '-4%',
                top: '54%',
                height: 4.5 * k,
                width: `${interpolate(since, [0.3, 0.48], [0, 108], clamp)}%`,
                background: '#ff4a3d',
                transform: 'rotate(-3deg)',
                borderRadius: 4,
              }}
            />
          ) : null}
          {w.huh ? (
            <span
              style={{
                position: 'absolute',
                left: '100%',
                top: '-0.42em',
                marginLeft: 3 * k,
                fontFamily: bangers,
                fontSize: '0.78em',
                color: '#8fcbff',
                opacity: interpolate(since, [0.22, 0.4], [0, 1], clamp),
                transform: `translateY(${Math.sin(t * 3) * 2 * k}px) rotate(${12 + Math.sin(t * 2.2) * 4}deg)`,
              }}
            >
              ?
            </span>
          ) : null}
        </span>{' '}
      </span>
    );
  };

  // small editor's note above the line; a leading > puts it below, a beat after the last word
  const tag = (raw: string, win?: LateNote) => {
    // note looks (user, 2026-12-07 "be creative in your editor comment styles"): [{sticky}..] [{stamp}..] [{seen}..] [{fix}old/new] [{call}..]
    const sm = raw.match(/^\{(\w+)\}/);
    const kind = sm ? sm[1] : '';
    const text = sm ? (kind === 'seen' ? '>' : '') + raw.slice(sm[0].length) : raw;
    if (kind && kind !== 'seen') return special(kind, text, win);
    const late = text.startsWith('>');
    const now = cap.start + t;
    const opacity = win
      ? interpolate(now, [win.a, win.a + 0.2, win.b - 0.3, win.b], [0, 1, 1, 0], clamp)
      : late ? interpolate(t, [last + 0.55, last + 0.75], [0, 1], clamp) : 1;
    // the editor has a personality (user, 2026-12-06): scribbled marker, own tilt per note, a bouncy pop in, a tiny idle sway
    const since = win ? now - win.a : t;
    const tilt = (random(text) - 0.5) * 8 + Math.sin(since * 2.2) * 0.8;
    const pop = interpolate(since, [0, 0.1, 0.2, 0.32], [0.4, 1.18, 0.94, 1], clamp);
    return (
      <div
        key={win?.a}
        style={{
          fontFamily: marker, fontSize: 30 * k, fontWeight: 400, letterSpacing: 0.4 * k, textTransform: 'none', lineHeight: 1.1,
          color: br > 0.5 ? '#1a1a1a' : '#ffd84d', WebkitTextStroke: `${5 * k}px ${br > 0.5 ? '#fff3b0' : '#120d00'}`, paintOrder: 'stroke fill',
          opacity, width: 'fit-content', margin: `0 auto ${6 * k}px`, transform: `rotate(${tilt}deg) scale(${pop})`,
          ...(late ? {position: 'absolute', left: 0, right: 0, top: '100%'} : {}),
          // read receipt under the player's line, like a chat app
          ...(kind === 'seen' ? {fontFamily: "'Segoe UI', Arial, sans-serif", fontSize: 25 * k, fontWeight: 600, color: '#d0d0d6', WebkitTextStroke: `${4 * k}px #111`,
            transform: 'none', marginTop: 8 * k, letterSpacing: 0.2 * k} : {}),
        }}
      >
        {kind === 'seen' ? '' : '['}{text.replace('>', '')}{kind === 'seen' ? '' : ']'}
      </div>
    );
  };

  const special = (kind: string, text: string, win?: LateNote) => {
    const now = cap.start + t;
    const since = win ? now - win.a : t;
    const opacity = win ? interpolate(now, [win.a, win.a + 0.15, win.b - 0.3, win.b], [0, 1, 1, 0], clamp) : 1;
    const tilt = (random(text) - 0.5) * 10;
    const base: CSSProperties = {width: 'fit-content', margin: `0 auto ${10 * k}px`, opacity, textTransform: 'none', lineHeight: 1.1, WebkitTextStroke: '0px'};
    const sans = "'Segoe UI', Arial, sans-serif";
    if (kind === 'sticky') {
      // a yellow sticky note slapped on the screen
      const slap = interpolate(since, [0, 0.12, 0.22, 0.3], [1.5, 0.92, 1.04, 1], clamp);
      return (<div key={win?.a} style={{...base, fontFamily: marker, fontSize: 28 * k, color: '#2a2100', background: '#ffe873', padding: `${10 * k}px ${16 * k}px ${12 * k}px`,
        boxShadow: `0 ${6 * k}px ${14 * k}px rgba(0,0,0,0.5)`, transform: `rotate(${tilt}deg) scale(${slap})`, borderRadius: 2 * k}}>{text}</div>);
    }
    if (kind === 'stamp') {
      // red rubber stamp: slams down big, settles
      const slam = interpolate(since, [0, 0.09, 0.16, 0.24], [2.4, 0.9, 1.05, 1], clamp);
      return (<div key={win?.a} style={{...base, fontFamily: bangers, fontSize: 34 * k, letterSpacing: 2 * k, textTransform: 'uppercase', color: '#e2342c',
        border: `${4 * k}px solid #e2342c`, outline: `${2 * k}px solid #e2342c`, outlineOffset: 3 * k, padding: `${2 * k}px ${14 * k}px`, borderRadius: 4 * k,
        background: 'rgba(20,0,0,0.35)', transform: `rotate(${-6 + tilt * 0.4}deg) scale(${slam})`, opacity: opacity * interpolate(since, [0, 0.05], [0, 0.92], clamp)}}>{text}</div>);
    }
    if (kind === 'fix') {
      // red-pen correction of the player's word: old word struck out, new word written over it
      const [old, neu] = text.split('/');
      const strike = interpolate(since, [0.05, 0.3], [0, 100], clamp);
      const write = interpolate(since, [0.35, 0.55], [0, 1], clamp);
      return (<div key={win?.a} style={{...base, fontFamily: marker, fontSize: 30 * k, transform: `rotate(${tilt * 0.6}deg)`}}>
        <span style={{position: 'relative', color: '#ffffff', WebkitTextStroke: `${5 * k}px #111`, paintOrder: 'stroke fill'}}>{old}
          <span style={{position: 'absolute', left: -4 * k, top: '52%', height: 5 * k, width: `calc(${strike}% + ${8 * k}px)`, background: '#ff3b30', borderRadius: 3 * k, transform: 'rotate(-4deg)'}} /></span>
        <span style={{marginLeft: 12 * k, color: '#ff3b30', WebkitTextStroke: `${5 * k}px #1a0000`, paintOrder: 'stroke fill', opacity: write,
          display: 'inline-block', transform: `rotate(-8deg) scale(${0.6 + 0.4 * write})`}}>{neu}</span></div>);
    }
    if (kind === 'call') {
      // phone notification banner sliding down
      const drop = interpolate(since, [0, 0.25], [-30, 0], {...clamp, easing: Easing.out(Easing.back(1.6))});
      return (<div key={win?.a} style={{...base, fontFamily: sans, fontSize: 24 * k, fontWeight: 600, color: '#fff', background: 'rgba(28,28,30,0.92)',
        padding: `${10 * k}px ${20 * k}px`, borderRadius: 22 * k, boxShadow: `0 ${4 * k}px ${12 * k}px rgba(0,0,0,0.5)`, transform: `translateY(${drop * k}px)`,
        display: 'flex', alignItems: 'center', gap: 10 * k}}>
        <span style={{background: '#ff3b30', borderRadius: '50%', width: 30 * k, height: 30 * k, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 * k}}>☎</span>{text}</div>);
    }
    return null;
  };

  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: bottom}}>
      <div
        style={{
          maxWidth,
          position: 'relative',
          textAlign: 'center',
          textWrap: 'balance',
          fontFamily: look.font,
          fontSize: look.size * k,
          fontWeight: cap.style === 'epic' ? 700 : 400,
          fontStyle: look.italic ? 'italic' : 'normal',
          textTransform: look.upper ? 'uppercase' : 'none',
          color: look.color,
          lineHeight: 1.25,
          letterSpacing: spacing * k,
          WebkitTextStroke: `${stroke * k}px ${mix([0, 0, 0], [250, 250, 250], br, 0.88)}`,
          paintOrder: 'stroke fill',
          textShadow: br > 0.5 ? 'none' : '0 3px 10px rgba(0,0,0,0.55)',
          opacity: lineOpacity,
          transform: line.join(' ') || undefined,
        }}
      >
        {notes ? notes.map((w) => tag(w.text, w)) : cap.tag && !cap.tag.startsWith('>') ? tag(cap.tag) : null}
        {fx === 'sing' ? note : null}
        {cap.words.map(word)}
        {fx === 'sing' ? <span style={{opacity: interpolate(t, [last + 0.1, last + 0.3], [0, 1], clamp)}}>{note}</span> : null}
        {cap.tag?.startsWith('>') ? tag(cap.tag) : null}
      </div>
    </AbsoluteFill>
  );
};
