import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';

const {fontFamily} = loadFont('normal', {weights: ['400'], subsets: ['latin']});
export const WARN_SECONDS = 5;
const YELLOW = '#ffd23f';

// One slim pill at the top: icon, label, countdown, and a bar that drains to the flash.
export const FlashWarning = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const enter = interpolate(t, [0, 0.25], [0, 1], {extrapolateRight: 'clamp'});
  const left = Math.max(1, Math.ceil(WARN_SECONDS - t));
  return (
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 170}}>
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          padding: '14px 30px 20px',
          borderRadius: 14,
          background: 'rgba(10,10,12,0.82)',
          color: 'white',
          fontFamily,
          fontSize: 38,
          letterSpacing: 1.5,
          opacity: enter,
          transform: `translateY(${(1 - enter) * -24}px)`,
        }}
      >
        <svg width={44} height={40} viewBox="0 0 44 40">
          <path d="M22 3 L41 37 H3 Z" fill={YELLOW} stroke={YELLOW} strokeWidth={4} strokeLinejoin="round" />
          <rect x={20} y={13} width={4} height={13} rx={2} fill="#111" />
          <circle cx={22} cy={31} r={2.5} fill="#111" />
        </svg>
        <span>FLASHBANG IN</span>
        <span style={{color: YELLOW, width: 24, textAlign: 'center'}}>{left}</span>
        <div
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            height: 6,
            width: `${100 * (1 - t / WARN_SECONDS)}%`,
            background: YELLOW,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

