import React from 'react';
import { registerRoot, Composition } from 'remotion';
import { Video } from './Video.jsx';
import spec from '../specs/orens-site-manager.json';

// The spec can be swapped at render time with inputProps: { spec }.
const Root = () => (
  <Composition
    id="Video"
    component={Video}
    defaultProps={{ spec }}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.round(props.spec.duration * props.spec.fps),
      fps: props.spec.fps, width: props.spec.width, height: props.spec.height,
    })}
    durationInFrames={480} fps={30} width={1080} height={1920}
  />
);
registerRoot(Root);
