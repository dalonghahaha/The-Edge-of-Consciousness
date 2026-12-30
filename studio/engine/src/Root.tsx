import React from "react";
import { Composition } from "remotion";
import currentData from "./current_episode.json";
import { EpisodeComp } from "./Episode";
import { FPS, H, W } from "./tokens";
import type { EpisodeBundle } from "./types";

const bundle = currentData as EpisodeBundle;

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Episode"
      component={EpisodeComp}
      defaultProps={{ bundle }}
      durationInFrames={bundle.timeline.totalFrames}
      fps={bundle.timeline.fps || FPS}
      width={W}
      height={H}
    />
  );
};
