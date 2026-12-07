import {Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const W = 256; // opening plus timbers
const H = 430;
const B = 26; // timber width
const LEAF = 92; // the open door, seen at an angle

// A small dark doorway above the caption, its door standing open. Empty at first, then Danny comes out of the dark, then he is closer.
// times are seconds from the start of this sequence
export const Doorway = ({danny, closer, end, bottom}: {danny: number; closer: number; end: number; bottom: number}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const show = interpolate(t, [0, 0.25, end - 0.2, end], [0, 1, 1, 0], clamp);
  const seen = interpolate(t, [danny, danny + 0.45], [0, 0.85], clamp);
  const near = interpolate(t, [closer, closer + 0.14], [0, 1], clamp);
  const grain = (dir: number) => `repeating-linear-gradient(${dir}deg, rgba(0,0,0,0.35) 0 1px, transparent 1px 5px, rgba(0,0,0,0.2) 5px 7px, transparent 7px 12px)`;
  const post = {position: 'absolute', top: B, width: B, bottom: 0, background: `${grain(90)}, linear-gradient(180deg, #4a3a29, #2c2116 70%, #15100a)`} as const;
  return (
    <div style={{position: 'absolute', left: (1080 - W) / 2 + LEAF / 4, bottom, width: W, height: H, opacity: show, filter: 'drop-shadow(0 0 14px rgba(0,0,0,0.9))'}}>
      {/* darkness spilling over the threshold */}
      <div style={{position: 'absolute', left: -30, right: -40, top: H - 3, height: 40, background: 'linear-gradient(180deg, #000, transparent)', clipPath: 'polygon(21% 0, 80% 0, 100% 100%, 0 100%)'}} />
      <div style={{position: 'absolute', left: B, top: B, width: W - 2 * B, height: H - B, background: '#010101', overflow: 'hidden'}}>
        <Img
          src={staticFile('danny.png')}
          style={{
            position: 'absolute', width: 250, left: -28, top: 22, transformOrigin: '53% 10%',
            transform: `translateY(${near * 14}px) scale(${1 + near * 0.55})`,
            opacity: seen + near * 0.15, filter: `saturate(0.5) brightness(${0.8 + near * 0.25}) contrast(1.15)`,
            maskImage: 'linear-gradient(90deg, transparent 4%, #000 20%, #000 78%, transparent 92%), linear-gradient(180deg, transparent 4.5%, #000 6%)', maskComposite: 'intersect',
          }}
        />
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.92) 100%)', boxShadow: 'inset 0 0 36px 10px #000'}} />
      </div>
      {/* the door itself, swung open towards us */}
      <div
        style={{
          position: 'absolute', left: B - LEAF, top: B - 14, width: LEAF, height: H - B + 44, clipPath: 'polygon(0 0, 100% 14px, 100% calc(100% - 30px), 0 100%)',
          background: `linear-gradient(180deg, transparent 17%, #1d1e20 17% 21%, transparent 21% 76%, #1d1e20 76% 80%, transparent 80%), repeating-linear-gradient(90deg, #0d0906 0 2px, transparent 2px 23px), ${grain(90)}, linear-gradient(90deg, #5a4631, #2a1f15)`,
        }}
      />
      <div style={{...post, right: 0}} />
      <div style={{position: 'absolute', left: 0, right: -8, top: 0, height: B + 2, background: `${grain(180)}, linear-gradient(90deg, #3b2d1f, #54422e 50%, #33271a)`, borderBottom: '3px solid #080503'}} />
    </div>
  );
};
