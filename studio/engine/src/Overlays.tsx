import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, SANS } from "./tokens";
import type { Clause } from "./types";

function speakerColor(speaker: string): string {
  switch (speaker) {
    case "林夏":
    case "少女林夏":
    case "小女孩":
    case "母亲":
    case "老妇人":
    case "玛莎":
    case "艾娃":
      return C.gold;
    case "老汤姆":
    case "晨光":
    case "帕斯卡":
    case "阿轩":
    case "陈博士":
    case "零":
      return "#DFC294";
    case "系统":
    case "联邦中枢":
    case "委员会":
    case "医监官":
    case "主管":
    case "前台服务者":
    case "镜面讯息":
    case "主持人":
    case "清道夫":
      return C.mistBlue;
    default:
      return "#D2DCE2";
  }
}

export const LocationStamp: React.FC<{ tag: string }> = ({ tag }) => {
  const frame = useCurrentFrame();
  if (!tag) return null;
  const op = Math.min(
    interpolate(frame, [6, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(frame, [74, 92], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  if (op <= 0.01) return null;
  const slideX = interpolate(frame, [6, 18], [-12, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ pointerEvents: "none", padding: "42px 54px" }}>
      <div
        style={{
          alignSelf: "flex-start",
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
          padding: "9px 20px",
          backgroundColor: "rgba(10, 15, 20, 0.74)",
          borderLeft: `3px solid ${C.gold}`,
          borderRadius: "0 4px 4px 0",
          boxShadow: "0 4px 18px rgba(0,0,0,0.45)",
          opacity: op,
          transform: `translateX(${slideX}px)`,
        }}
      >
        <span
          style={{
            fontFamily: SANS,
            fontSize: 22,
            fontWeight: 500,
            color: C.coldWhite,
            letterSpacing: 3,
          }}
        >
          {tag}
        </span>
      </div>
    </AbsoluteFill>
  );
};

export const SubtitleBand: React.FC<{ clauses: Clause[] }> = ({ clauses }) => {
  const frame = useCurrentFrame();
  let cur: Clause | null = null;
  for (const cl of clauses) {
    if (frame >= cl.startFrame && frame < cl.endFrame) {
      cur = cl;
      break;
    }
  }
  if (!cur) return null;

  const local = frame - cur.startFrame;
  const durF = Math.max(8, cur.endFrame - cur.startFrame);
  const opacity = Math.min(
    interpolate(local, [0, 3], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(local, [durF - 3, durF], [1, 0], { extrapolateLeft: "clamp" }),
  );
  const isDialogue = cur.speaker !== "旁白";
  const accent = speakerColor(cur.speaker);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", justifyContent: "flex-end", alignItems: "center" }}>
      <div
        style={{
          width: "100%",
          padding: "64px 110px 44px",
          background:
            "linear-gradient(180deg, rgba(10,14,18,0) 0%, rgba(10,14,18,0.52) 45%, rgba(10,14,18,0.86) 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          opacity,
        }}
      >
        {isDialogue && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "3px 15px",
              borderRadius: 999,
              backgroundColor: "rgba(12,17,22,0.78)",
              border: `1px solid ${accent}77`,
              boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: accent,
                boxShadow: `0 0 8px ${accent}`,
              }}
            />
            <span
              style={{
                fontFamily: SANS,
                fontSize: 20,
                fontWeight: 600,
                color: accent,
                letterSpacing: 3,
              }}
            >
              {cur.speaker}
            </span>
          </div>
        )}
        <div
          style={{
            fontFamily: SANS,
            fontSize: 38,
            fontWeight: isDialogue ? 500 : 400,
            color: isDialogue ? "#F6F3EA" : C.coldWhite,
            letterSpacing: 2.4,
            lineHeight: 1.38,
            textAlign: "center",
            maxWidth: 1580,
            textShadow: "0 2px 16px rgba(0,0,0,0.96), 0 0 5px rgba(0,0,0,0.9)",
          }}
        >
          {cur.text}
        </div>
      </div>
    </AbsoluteFill>
  );
};
