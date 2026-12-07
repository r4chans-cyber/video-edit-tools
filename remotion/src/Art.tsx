import type {CSSProperties} from 'react';

// Word art: the word itself looks like the thing. Text is drawn twice, outline below and texture on top.
const wood =
  // two iron hoops over upright staves
  'linear-gradient(180deg, transparent 36%, #7a5a3a 36%, #8b8f94 38%, #8b8f94 42%, #7a5a3a 44%, transparent 44%, transparent 68%, #7a5a3a 68%, #8b8f94 70%, #8b8f94 74%, #7a5a3a 76%, transparent 76%),' +
  'repeating-linear-gradient(90deg, #e0a260 0 0.13em, #cf8c48 0.13em 0.25em, #94592a 0.25em 0.27em)';
const crust = 'linear-gradient(180deg, #f3c27a 0%, #d98f3f 45%, #a65c22 100%)';

export const ArtText = ({text, kind}: {text: string; kind: 'barrel' | 'pie'}) => {
  const top: CSSProperties = {
    position: 'absolute', left: 0, top: 0, whiteSpace: 'pre', color: 'transparent', WebkitTextStroke: '0px transparent', textShadow: 'none',
    backgroundImage: kind === 'barrel' ? wood : crust, backgroundClip: 'text', WebkitBackgroundClip: 'text',
  };
  return (
    <span style={{position: 'relative', display: 'inline-block', whiteSpace: 'pre'}}>
      <span style={{color: '#3a2110'}}>{text}</span>
      <span style={top}>{text}</span>
    </span>
  );
};

// tag: 0-1, a paper name tag slaps onto the barrel
export const Barrel = ({h, tag = 0, bare}: {h: string; tag?: number; bare?: boolean}) => (
  <svg viewBox="0 0 80 100" style={{height: h, width: 'auto', overflow: 'visible', verticalAlign: '-0.15em', margin: bare ? 0 : '-0.5em 0.12em 0'}}>
    <defs>
      <linearGradient id="bw" x1="0" x2="1"><stop offset="0" stopColor="#6b3d1a" /><stop offset=".35" stopColor="#cf9152" /><stop offset=".6" stopColor="#b87a3e" /><stop offset="1" stopColor="#5a3214" /></linearGradient>
      <linearGradient id="bi" x1="0" x2="1"><stop offset="0" stopColor="#3c3f43" /><stop offset=".35" stopColor="#b9bdc2" /><stop offset="1" stopColor="#34373a" /></linearGradient>
      <clipPath id="bc"><path d="M14 8 Q40 1 66 8 Q80 50 66 92 Q40 99 14 92 Q0 50 14 8Z" /></clipPath>
    </defs>
    <path d="M14 8 Q40 1 66 8 Q80 50 66 92 Q40 99 14 92 Q0 50 14 8Z" fill="url(#bw)" stroke="#0b0704" strokeWidth="7" style={{paintOrder: 'stroke'}} />
    <g clipPath="url(#bc)" fill="none">
      <path d="M26 0Q18 50 26 100M40 0V100M54 0Q62 50 54 100" stroke="#59310f" strokeWidth="2" />
      <path d="M0 25Q40 33 80 25M0 73Q40 81 80 73" stroke="url(#bi)" strokeWidth="9" />
      <path d="M0 8Q40 15 80 8" stroke="#6b3d1a" strokeWidth="3" />
    </g>
    {tag > 0 ? (
      <g opacity={Math.min(1, tag * 3)} transform={`translate(40 50) rotate(${-8 * tag}) scale(${1.5 - 0.5 * tag})`}>
        <rect x="-45" y="-16" width="90" height="32" rx="2" fill="#f3ead2" stroke="#2a1a0c" strokeWidth="2.5" />
        <text y="7.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="21" letterSpacing="0" fill="#1b1209" stroke="none">DANNY</text>
      </g>
    ) : null}
  </svg>
);

// left: 1 whole, 2 a big piece gone, 3 nearly eaten
export const Pie = ({h, left}: {h: string; left: 1 | 2 | 3}) => {
  const end = [0, 359.9, 235, 60][left];
  const p = (a: number, r: number) => `${50 + r * Math.cos((a * Math.PI) / 180)} ${50 + r * Math.sin((a * Math.PI) / 180)}`;
  const wedge = (r: number) => `M50 50L${p(0, r)}A${r} ${r} 0 ${end > 180 ? 1 : 0} 1 ${p(end, r)}Z`;
  const nuts = [[20, 14], [75, 18], [140, 14], [200, 18], [275, 14], [330, 20], [42, 27], [105, 29], [165, 28], [222, 29], [300, 28]].filter(([a]) => a > 8 && a < end - 8);
  return (
    <svg viewBox="0 0 100 100" style={{height: h, width: 'auto', overflow: 'visible', verticalAlign: '-0.2em'}}>
      <circle cx="50" cy="50" r="47" fill="#8d9298" stroke="#0b0704" strokeWidth="6" style={{paintOrder: 'stroke'}} />
      <circle cx="50" cy="50" r="41" fill="#6d7278" />
      <path d={wedge(43)} fill="#e2a656" stroke="#7a4417" strokeWidth="1.5" />
      <path d={wedge(35)} fill="#8a4a1c" />
      {nuts.map(([a, r]) => {
        const [x, y] = p(a, r).split(' ');
        return <ellipse key={a} cx={x} cy={y} rx="6.5" ry="3.8" fill="#c9803a" stroke="#54290c" strokeWidth="1.5" transform={`rotate(${a} ${x} ${y})`} />;
      })}
      {left === 3 ? <g fill="#e2a656"><circle cx="30" cy="40" r="2.5" /><circle cx="42" cy="28" r="2" /><circle cx="26" cy="60" r="2" /><circle cx="60" cy="30" r="2.5" /></g> : null}
    </svg>
  );
};
