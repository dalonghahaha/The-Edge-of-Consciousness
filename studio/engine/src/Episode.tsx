import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { EndCard, OpenCard } from "./Cards";
import { ComicScene } from "./ComicScene";
import { SeriesIntro } from "./SeriesIntro";
import type { EpisodeBundle } from "./types";

export const EpisodeComp: React.FC<{ bundle: EpisodeBundle }> = ({ bundle }) => {
  const { meta, timeline } = bundle;
  const { introFrames = 0, openFrames, endFrames, totalFrames, masterAudio, scenes } = timeline;
  const endStart = totalFrames - endFrames;

  return (
    <AbsoluteFill style={{ backgroundColor: "#040609" }}>
      {introFrames > 0 && (
        <Sequence from={0} durationInFrames={introFrames}>
          <SeriesIntro meta={meta} />
        </Sequence>
      )}

      {openFrames > 0 && (
        <Sequence from={introFrames} durationInFrames={openFrames}>
          <OpenCard meta={meta} />
        </Sequence>
      )}

      {scenes.map((sc, i) => (
        <Sequence key={sc.id} from={sc.startFrame} durationInFrames={sc.frames}>
          <ComicScene
            scene={sc}
            prevImage={i > 0 ? scenes[i - 1].image : undefined}
            prevWorld={i > 0 ? scenes[i - 1].world : undefined}
            index={i}
          />
        </Sequence>
      ))}

      <Sequence from={endStart} durationInFrames={endFrames}>
        <EndCard meta={meta} />
      </Sequence>

      <Audio src={staticFile(masterAudio)} />
    </AbsoluteFill>
  );
};
