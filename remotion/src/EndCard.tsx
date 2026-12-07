// Outro end cards for cross-posted Shorts (TikTok / Instagram) and the YouTube copies.
// Rendered as transparent ProRes 4444 and laid over the finished Shorts by tools/add_outro.py.
//  pill   = slides up in the lower band for the last ~2 s (no extra length, loop kept)
//  card   = 2 s tail after the Short: big profile picture + text over the frozen, darkened last frame
//  bubble = profile picture pops up bottom-left and "says" the text in a speech bubble (last ~2 s, no wobble)
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';
import {loadFont as loadHand} from '@remotion/google-fonts/PatrickHand';

const anton = loadFont('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const hand = loadHand('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const RED = '#e0302b';

export type EndCardProps = {variant: 'pill' | 'card' | 'bubble'; line1: string; line2: string; seconds?: number};

const Pfp: React.FC<{size: number; ring?: number}> = ({size, ring = 8}) => (
  <div style={{width: size, height: size, borderRadius: '50%', overflow: 'hidden', border: `${ring}px solid white`, boxShadow: '0 6px 24px rgba(0,0,0,0.7)', flexShrink: 0}}>
    <Img src={staticFile('brand/pfp_side_eye.png')} style={{width: '100%', height: '100%'}} />
  </div>
);

const outline = (px: number) => ({WebkitTextStroke: `${px}px rgba(0,0,0,0.92)`, paintOrder: 'stroke fill' as const});

export const EndCard: React.FC<EndCardProps> = ({variant, line1, line2}) => {
  const f = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const pop = spring({frame: f, fps, config: {damping: 11, stiffness: 140}});
  const out = interpolate(f, [durationInFrames - 10, durationInFrames - 1], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  if (variant === 'pill') {
    const y = interpolate(pop, [0, 1], [70, 0]);
    return (
      <AbsoluteFill>
        <div style={{position: 'absolute', top: 1405, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: Math.min(1, pop * 1.4) * out, transform: `translateY(${y}px)`}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 26, padding: '14px 40px 14px 14px', borderRadius: 999, background: 'rgba(12,12,12,0.88)', border: `5px solid ${RED}`}}>
            <Pfp size={128} ring={5} />
            <div style={{lineHeight: 1.12}}>
              <div style={{fontFamily: anton, fontSize: 44, color: 'white', letterSpacing: 1}}>{line1}</div>
              <div style={{fontFamily: anton, fontSize: 60, color: RED}}>{line2}</div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  if (variant === 'card') {
    const s = interpolate(pop, [0, 1], [0.6, 1]);
    const t2 = spring({frame: f - 8, fps, config: {damping: 13}});
    return (
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: out}}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: -120, transform: `scale(${s})`, opacity: Math.min(1, pop * 1.5)}}>
          <Pfp size={430} ring={10} />
        </div>
        <div style={{marginTop: 50, textAlign: 'center', opacity: t2, transform: `translateY(${(1 - t2) * 40}px)`}}>
          <div style={{fontFamily: anton, fontSize: 74, color: 'white', ...outline(12)}}>{line1}</div>
          <div style={{fontFamily: anton, fontSize: 104, color: RED, marginTop: 6, ...outline(14)}}>{line2}</div>
        </div>
      </AbsoluteFill>
    );
  }

  // bubble
  const head = interpolate(pop, [0, 1], [260, 0]);
  const b = spring({frame: f - 10, fps, config: {damping: 10, stiffness: 160}});
  return (
    <AbsoluteFill style={{opacity: out}}>
      <div style={{position: 'absolute', left: 70, top: 1395, transform: `translateY(${head}px)`}}>
        <Pfp size={190} ring={7} />
      </div>
      <div style={{position: 'absolute', left: 290, top: 1385, transform: `scale(${b})`, transformOrigin: '0% 70%'}}>
        <div style={{position: 'relative', background: 'white', borderRadius: 34, padding: '16px 30px 18px', border: '5px solid #111', boxShadow: '0 6px 18px rgba(0,0,0,0.6)'}}>
          <div style={{fontFamily: hand, fontSize: 56, color: '#111', lineHeight: 1.0, maxWidth: 560}}>{line1}</div>
          <div style={{fontFamily: anton, fontSize: 70, color: RED, lineHeight: 1.15}}>{line2}</div>
          <div style={{position: 'absolute', left: -30, top: 92, width: 0, height: 0, borderTop: '20px solid transparent', borderBottom: '20px solid transparent', borderRight: '32px solid #111'}} />
          <div style={{position: 'absolute', left: -21, top: 96, width: 0, height: 0, borderTop: '16px solid transparent', borderBottom: '16px solid transparent', borderRight: '26px solid white'}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
