export type EpisodeMeta = {
  id: string;
  episodeNumber: number;
  seriesTitle: string;
  seriesEnglish: string;
  episodeLabel: string;
  title: string;
  subtitle: string;
  endTitle: string;
  nextPreview: string;
};

export type Clause = {
  speaker: string;
  text: string;
  startFrame: number;
  endFrame: number;
};

export type Scene = {
  id: string;
  image: string;
  world: "reality" | "network";
  transitionIn: string;
  transitionOut: string;
  locationTag: string;
  fx: string;
  still: boolean;
  startFrame: number;
  frames: number;
  clauses: Clause[];
};

export type EpisodeTimeline = {
  fps: number;
  openFrames: number;
  endFrames: number;
  totalFrames: number;
  masterAudio: string;
  scenes: Scene[];
};

export type EpisodeBundle = {
  meta: EpisodeMeta;
  timeline: EpisodeTimeline;
};
