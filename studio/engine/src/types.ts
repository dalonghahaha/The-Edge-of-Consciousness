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
  seriesIntro?: boolean;
  introSec?: number;
};

export type Clause = {
  speaker: string;
  text: string;
  startFrame: number;
  endFrame: number;
  hud?: boolean;
};

export type CameraSpec = {
  fromX?: number;
  fromY?: number;
  fromScale?: number;
  toX?: number;
  toY?: number;
  toScale?: number;
};

export type ChapterCardSpec = {
  numeral: string;
  title: string;
  subtitle?: string;
  frames?: number;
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
  cam?: CameraSpec | null;
  chapterCard?: ChapterCardSpec | null;
  heroQuote?: boolean;
  startFrame: number;
  frames: number;
  clauses: Clause[];
};

export type EpisodeTimeline = {
  fps: number;
  introFrames: number;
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
