import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, MONO, SANS, SERIF } from "./tokens";
import type { Clause } from "./types";

const HUD_SPEAKERS = new Set(["系统", "联邦中枢", "镜面讯息"]);

function speakerColor(speaker: string): string {
  switch (speaker) {
    case "林夏":
    case "少女林夏":
    case "小女孩":
    case "小男孩":
    case "母亲":
    case "父亲":
    case "老妇人":
    case "沈岚":
    case "苏琴":
    case "阿泽":
    case "老诗人":
    case "玛莎":
    case "艾娃":
      return C.gold;
    case "老汤姆":
    case "晨光":
    case "队员":
    case "帕斯卡":
    case "阿轩":
    case "陈博士":
    case "零":
    case "轮椅老人":
      return "#DFC294";
    case "系统":
    case "联邦中枢":
    case "委员会":
    case "医监官":
    case "心理官":
    case "主管":
    case "前台服务者":
    case "高空播报":
    case "镜面讯息":
    case "主持人":
    case "清道夫":
    case "周芮":
      return C.mistBlue;
    default:
      return "#D2DCE2";
  }
}

export const LocationStamp: React.FC<{ tag: string; world: "reality" | "network"; delayFrames?: number }> = ({
  tag,
  world,
  delayFrames = 0,
}) => {
  const frame = useCurrentFrame() - delayFrames;
  if (!tag || frame < 0) return null;
  const op = Math.min(
    interpolate(frame, [6, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(frame, [74, 92], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  if (op <= 0.01) return null;
  const slideX = interpolate(frame, [6, 18], [-12, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const topPad = world === "reality" ? 104 : 42;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", padding: `${topPad}px 54px`, zIndex: 12 }}>
      <div
        style={{
          alignSelf: "flex-start",
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
          padding: "8px 18px",
          backgroundColor: world === "network" ? "rgba(10, 18, 26, 0.72)" : "rgba(12, 14, 17, 0.74)",
          borderLeft: `3px solid ${world === "network" ? C.mistBlue : C.gold}`,
          borderRadius: "0 4px 4px 0",
          boxShadow: "0 4px 18px rgba(0,0,0,0.45)",
          opacity: op,
          transform: `translateX(${slideX}px)`,
        }}
      >
        <span
          style={{
            fontFamily: SANS,
            fontSize: 21,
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

export const SubtitleBand: React.FC<{
  clauses: Clause[];
  world: "reality" | "network";
  heroQuote?: boolean;
}> = ({ clauses, world, heroQuote }) => {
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
  const isHud = cur.hud || HUD_SPEAKERS.has(cur.speaker);
  const accent = speakerColor(cur.speaker);

  // Diegetic 科幻 HUD 字幕（系统 / 联邦中枢 / 镜面讯息：打字机逐字显示 + 扫描框）
  if (isHud) {
    const chars = Array.from(cur.text);
    const revealCount = Math.min(
      chars.length,
      Math.max(1, Math.floor(interpolate(local, [0, Math.min(durF * 0.58, 34)], [1, chars.length], { extrapolateRight: "clamp" }))),
    );
    const typed = chars.slice(0, revealCount).join("");
    const cursorOn = Math.floor(frame / 4) % 2 === 0;
    const isMirror = cur.speaker === "镜面讯息";

    return (
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          justifyContent: "flex-end",
          alignItems: "center",
          paddingBottom: world === "reality" ? 102 : 48,
          zIndex: 14,
          opacity,
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            padding: "16px 28px",
            backgroundColor: isMirror ? "rgba(10, 18, 26, 0.72)" : "rgba(8, 16, 24, 0.84)",
            border: `1px solid ${isMirror ? "rgba(218,242,255,0.52)" : "rgba(159,182,195,0.48)"}`,
            borderLeft: `4px solid ${isMirror ? "#E0F4FF" : C.mistBlue}`,
            boxShadow: "0 8px 28px rgba(0,0,0,0.6), inset 0 0 24px rgba(159,182,195,0.08)",
            backdropFilter: "blur(4px)",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div
            style={{
              fontFamily: MONO,
              fontSize: 13,
              letterSpacing: 4,
              color: isMirror ? "#D8F2FF" : C.mistBlue,
              opacity: 0.88,
            }}
          >
            {isMirror ? "[ ANOMALY // MIRROR_CHANNEL ]" : `[ SYS // ${cur.speaker} ]`}
          </div>
          <div
            style={{
              fontFamily: MONO,
              fontSize: isMirror ? 36 : 33,
              fontWeight: 500,
              color: "#EDF6FC",
              letterSpacing: 2.5,
              lineHeight: 1.42,
              textShadow: "0 0 14px rgba(159,182,195,0.55)",
            }}
          >
            {typed}
            <span style={{ opacity: cursorOn ? 0.9 : 0, color: C.gold }}>▌</span>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 常规人类对白 & 旁白：解放底部构图，紧凑底衬 + 适配现实世界宽银幕黑边
  const padBottom = world === "reality" ? 26 : 36;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", justifyContent: "flex-end", alignItems: "center", zIndex: 14 }}>
      <div
        style={{
          width: "100%",
          padding: `22px 110px ${padBottom}px`,
          background:
            world === "reality"
              ? "linear-gradient(180deg, rgba(6,8,11,0) 0%, rgba(6,8,11,0.42) 38%, rgba(6,8,11,0.78) 100%)"
              : "linear-gradient(180deg, rgba(8,12,16,0) 0%, rgba(8,12,16,0.46) 44%, rgba(8,12,16,0.74) 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 7,
          opacity,
        }}
      >
        {isDialogue && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "2px 13px",
              borderRadius: 999,
              backgroundColor: "rgba(10,14,19,0.76)",
              border: `1px solid ${accent}66`,
              boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
            }}
          >
            <span
              style={{
                width: 5.5,
                height: 5.5,
                borderRadius: "50%",
                backgroundColor: accent,
                boxShadow: `0 0 8px ${accent}`,
              }}
            />
            <span
              style={{
                fontFamily: SANS,
                fontSize: 18,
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
            fontFamily: heroQuote ? SERIF : SANS,
            fontSize: heroQuote ? 41 : 37,
            fontWeight: isDialogue || heroQuote ? 500 : 400,
            color: heroQuote ? "#FFF4D6" : isDialogue ? "#F6F3EA" : C.coldWhite,
            letterSpacing: heroQuote ? 3.5 : 2.3,
            lineHeight: 1.36,
            textAlign: "center",
            maxWidth: 1600,
            textShadow:
              "0 2px 12px rgba(0,0,0,0.98), 0 0 4px rgba(0,0,0,0.96), 0 1px 2px rgba(0,0,0,0.98)",
          }}
        >
          {cur.text}
        </div>
      </div>
    </AbsoluteFill>
  );
};
