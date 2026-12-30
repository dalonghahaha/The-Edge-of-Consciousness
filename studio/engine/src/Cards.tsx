import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, MONO, SANS, SERIF } from "./tokens";
import type { ChapterCardSpec, EpisodeMeta } from "./types";

export const OpenCard: React.FC<{ meta: EpisodeMeta }> = ({ meta }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fadeIn = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [durationInFrames - 18, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
  });
  const lineW = interpolate(frame, [8, 48], [0, 280], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const subOp = interpolate(frame, [20, 42], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(frame, [0, durationInFrames], [1.0, 1.03], { extrapolateRight: "clamp" });
  const epCode = String(meta.episodeNumber).padStart(2, "0");

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#080B10",
        justifyContent: "center",
        alignItems: "center",
        opacity: Math.min(fadeIn, fadeOut),
      }}
    >
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 68% 28% at 50% 62%, rgba(166,72,55,0.16) 0%, rgba(43,52,59,0.08) 48%, transparent 78%)",
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `scale(${scale})`,
        }}
      >
        <div
          style={{
            fontFamily: MONO,
            fontSize: 16,
            letterSpacing: 8,
            color: C.ochre,
            opacity: 0.8,
            marginBottom: 18,
          }}
        >
          EPISODE {epCode} · {meta.seriesEnglish}
        </div>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 74,
            fontWeight: 600,
            letterSpacing: 18,
            color: C.coldWhite,
            textIndent: 18,
            textShadow: "0 6px 28px rgba(0,0,0,0.7)",
          }}
        >
          {meta.title}
        </div>
        <div
          style={{
            width: lineW,
            height: 1.5,
            background: `linear-gradient(90deg, transparent, ${C.rust}, ${C.gold}, transparent)`,
            margin: "26px 0 22px",
          }}
        />
        <div
          style={{
            fontFamily: SANS,
            fontSize: 26,
            fontWeight: 400,
            letterSpacing: 10,
            color: C.mistBlue,
            opacity: subOp,
            textIndent: 10,
          }}
        >
          {meta.subtitle}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ChapterOverlay: React.FC<{ card: ChapterCardSpec }> = ({ card }) => {
  const frame = useCurrentFrame();
  const total = card.frames || 48;
  if (frame >= total) return null;
  const bgOp = interpolate(frame, [0, 8, total - 12, total], [1, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const textOp = interpolate(frame, [4, 14, total - 14, total - 4], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lineW = interpolate(frame, [6, 26], [0, 180], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#05070A",
        justifyContent: "center",
        alignItems: "center",
        opacity: bgOp,
        zIndex: 30,
        pointerEvents: "none",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", opacity: textOp }}>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 18,
            letterSpacing: 10,
            color: C.gold,
            marginBottom: 14,
            textIndent: 10,
          }}
        >
          ACT {card.numeral}
        </div>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 56,
            fontWeight: 600,
            letterSpacing: 18,
            color: C.coldWhite,
            textIndent: 18,
          }}
        >
          {card.title}
        </div>
        <div
          style={{
            width: lineW,
            height: 1.5,
            background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
            margin: "20px 0 16px",
          }}
        />
        {card.subtitle && (
          <div
            style={{
              fontFamily: SANS,
              fontSize: 20,
              letterSpacing: 6,
              color: C.mistBlue,
              opacity: 0.85,
            }}
          >
            {card.subtitle}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const EndCard: React.FC<{ meta: EpisodeMeta }> = ({ meta }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const titleOp = interpolate(frame, [24, 52], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const nextOp = interpolate(frame, [62, 88], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [durationInFrames - 24, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#06080B",
        justifyContent: "center",
        alignItems: "center",
        opacity: fadeOut,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 54,
            letterSpacing: 16,
            color: C.coldWhite,
            opacity: titleOp,
            textIndent: 16,
          }}
        >
          {meta.endTitle}
        </div>
        <div
          style={{
            width: 140,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${C.rust}, transparent)`,
            opacity: nextOp,
          }}
        />
        <div
          style={{
            fontFamily: SANS,
            fontSize: 22,
            letterSpacing: 6,
            color: C.ochre,
            opacity: nextOp * 0.9,
          }}
        >
          {meta.nextPreview}
        </div>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 13,
            letterSpacing: 5,
            color: "rgba(159,182,195,0.45)",
            opacity: nextOp,
            marginTop: 12,
          }}
        >
          {meta.seriesEnglish}
        </div>
      </div>
    </AbsoluteFill>
  );
};
