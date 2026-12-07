// One-off text label as a transparent still, in a caption font (Part 8: Danny's red "found what?" tracked onto Danny).
import {AbsoluteFill} from 'remotion';
import {loadFont as loadCreep} from '@remotion/google-fonts/Creepster';
const creep = loadCreep('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
export const Label = ({text = 'found what?'}: {text?: string}) => (
  <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
    <div style={{fontFamily: creep, fontSize: 130, color: '#d6332a', letterSpacing: 2, WebkitTextStroke: '16px #0b0000', paintOrder: 'stroke fill',
                 textShadow: '0 6px 18px rgba(0,0,0,0.7)'}}>{text}</div>
  </AbsoluteFill>
);
