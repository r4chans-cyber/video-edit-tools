import {Composition, Still} from 'remotion';
import {Short, SHORTS} from './Short';
import {STRIP, Strip, TOP_H, TOP_SECONDS, Top} from './Strip';
import {MicBadge} from './MicBadge';
import {Label} from './Label';
import data from './episode.json';
import {EndCard} from './EndCard';

const FPS = 30;

export const Root = () => (
  <>
    <Composition id="Strip" component={Strip} width={STRIP.w} height={STRIP.h} fps={FPS} durationInFrames={Math.ceil(data.duration * FPS)} />
    <Composition id="Top" component={Top} width={1920} height={TOP_H} fps={FPS} durationInFrames={Math.round(TOP_SECONDS * FPS)} />
    <Composition id="EndCard" component={EndCard} width={1080} height={1920} fps={60} durationInFrames={180}
      defaultProps={{variant: 'pill' as const, line1: 'FULL EPISODES ON YOUTUBE', line2: '@yourchannel'}}
      calculateMetadata={({props}) => ({durationInFrames: Math.round((props.seconds ?? 2) * 60)})} />
    <Still id="Label" component={Label} width={1500} height={260} />
    <Still id="MicBadge" component={MicBadge} width={1920} height={80} />
    {Object.entries(SHORTS).map(([id, s]) => (
      <Composition
        key={id}
        id={id.replace(/_/g, '-')}
        component={Short}
        defaultProps={{id}}
        width={1080}
        height={1920}
        fps={60}
        durationInFrames={Math.floor(s.duration * 60)}
      />
    ))}
  </>
);
