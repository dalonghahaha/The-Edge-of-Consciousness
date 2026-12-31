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

export type CutInSpec = {
  atRatio?: number;
  scale?: number;
  x?: number;
  y?: number;
  endScale?: number;
  style?: "hard" | "push";
};

export type PanelInsetSpec = {
  side?: "left" | "right";
  startRatio?: number;
  endRatio?: number;
  originX?: number; // 0..100 (%)
  originY?: number; // 0..100 (%)
  zoom?: number;
  label?: string;
};

export type FocusCueSpec = {
  atRatio?: number;
  dimOuter?: number;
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
  cutIn?: CutInSpec | null;
  panelInset?: PanelInsetSpec | null;
  focusCue?: FocusCueSpec | null;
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
