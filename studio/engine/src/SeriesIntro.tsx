import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { C, H, MONO, SANS, SERIF, W } from "./tokens";
import type { EpisodeMeta } from "./types";

type MirrorPair = {
  start: number;
  end: number;
  leftImg: string;
  leftShiftX: number;
  leftTag: string;
  rightImg: string;
  rightShiftX: number;
  rightTag: string;
};

// 方案 A《边界线 / 1% vs 99%》— 22.0 秒（660 帧 @ 30fps）冷峻哲学电影片头
// 4 组双世界对位镜像（帧 66 -> 402，每组约 84 帧 = 2.8s，带 18 帧丝滑交叉淡变）
const PAIRS: MirrorPair[] = [
  {
    start: 66,
    end: 156,
    leftImg: "shared/intro/intro_01.jpg",
    leftShiftX: 0,
    leftTag: "REALITY · 1%",
    rightImg: "shared/intro/intro_03.jpg",
    rightShiftX: 0,
    rightTag: "ENDLESS · 99%",
  },
  {
    start: 142,
    end: 240,
    leftImg: "shared/characters/LAOTANGMU.jpg",
    leftShiftX: -12,
    leftTag: "THE MENDER",
    rightImg: "shared/characters/LINXIA.jpg",
    rightShiftX: 14,
    rightTag: "THE SCULPTOR",
  },
  {
    start: 226,
    end: 324,
    leftImg: "shared/characters/CHENGUANG.jpg",
    leftShiftX: -18,
    leftTag: "FLESH & RUST",
    rightImg: "shared/intro/intro_05.jpg",
    rightShiftX: 0,
    rightTag: "ORDER & GLASS",
  },
  {
    start: 310,
    end: 408,
    leftImg: "shared/characters/DRCHEN.jpg",
    leftShiftX: -18,
    leftTag: "MEMORY",
    rightImg: "shared/intro/intro_04.jpg",
    rightShiftX: 6,
    rightTag: "ILLUSION",
  },
];

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 方案 A《边界线 / 1% vs 99%》（22.0 秒 / 660 帧 @ 30fps）：
 * 0-68 帧（0.0-2.3s）  ：深黑虚空中一根 1.5px 垂直微光边界线缓缓垂落，划分 1% 现实与 99% 无尽网络
 * 66-408 帧（2.2-13.6s）：4 组冷峻双世界镜像对位呼吸（左 2.39:1 暗暖胶片现实 vs 右无边框临床纯白网络）
 * 400-516 帧（13.3-17.2s）：边界触碰与碎裂（现实尘土人手与金色数字手隔镜相触 → 帧 456 裂痕蔓延 → 光尘消散）
 * 512-660 帧（17.1-22.0s）：极简高贵冷白微金衬线主标题《意识的边疆》沉静定格与余韵落黑
 */
export const SeriesIntro: React.FC<{ meta: EpisodeMeta }> = ({ meta }) => {
  const frame = useCurrentFrame();

  // 中央垂直边界线高度（0 -> 60 帧优雅垂落；456 帧碎裂淡出）
  const edgeLineH = interpolate(frame, [4, 62], [0, H], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const edgeLineOp =
    frame < 456
      ? interpolate(frame, [4, 24], [0, 0.92], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : interpolate(frame, [456, 488], [0.92, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Phase 1 极简两侧微字（18-68 帧）
  const introSubOp = Math.min(
    interpolate(frame, [18, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(frame, [58, 74], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );

  // Phase 3: 400-518 边界触碰与碎裂（intro_06.jpg）
  const touchOp = Math.min(
    interpolate(frame, [398, 418], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(frame, [494, 520], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const touchScale = interpolate(frame, [398, 518], [1.03, 1.13], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const crackProg = interpolate(frame, [452, 474], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const crackFlash = interpolate(frame, [454, 459, 478], [0, 0.58, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Phase 4: 512-660 极简冷峻主标题定格（无花哨漫画底图，高贵电影质感）
  const titleIn = interpolate(frame, [514, 552], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const titleTrack = interpolate(frame, [514, 595], [46, 30], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const titleSweep = interpolate(frame, [550, 622], [-30, 130], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const axisW = interpolate(frame, [536, 590], [0, 420], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const engOp = interpolate(frame, [552, 584], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const outroFade = interpolate(frame, [634, 660], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 36 颗极克制冷金光尘（456 帧玻璃裂开后缓缓漂浮收束）
  const dust = Array.from({ length: 36 }, (_, i) => {
    const startX = W / 2 + (seeded(i * 7 + 1) - 0.5) * 80;
    const startY = seeded(i * 7 + 2) * H;
    const dx = (seeded(i * 7 + 3) - 0.5) * 620;
    const dy = (seeded(i * 7 + 4) - 0.5) * 280;
    const t = interpolate(frame, [456, 635], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const op =
      frame >= 456
        ? Math.min(
            interpolate(frame, [456, 470], [0, 0.72], { extrapolateRight: "clamp" }),
            interpolate(frame, [580, 645], [0.72, 0.12], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          ) * (0.4 + 0.6 * seeded(i * 7 + 5))
        : 0;
    return {
      x: startX + dx * t,
      y: startY + dy * t,
      r: 1.0 + seeded(i * 7 + 6) * 2.1,
      op,
      col: i % 2 === 0 ? "#EDE0BD" : "#B4CFDF",
    };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070A", overflow: "hidden", opacity: outroFade }}>
      {/* 左右双世界极微底色呼吸 */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 46% 60% at 24% 52%, rgba(166,94,62,0.12) 0%, transparent 72%), radial-gradient(ellipse 46% 60% at 76% 52%, rgba(146,184,206,0.11) 0%, transparent 72%)",
          pointerEvents: "none",
        }}
      />

      {/* PHASE 1: 开篇两侧极简比例词 */}
      {introSubOp > 0.01 && (
        <AbsoluteFill style={{ pointerEvents: "none", opacity: introSubOp }}>
          <div
            style={{
              position: "absolute",
              right: "54%",
              top: "50%",
              transform: "translateY(-50%)",
              textAlign: "right",
              fontFamily: MONO,
              fontSize: 18,
              letterSpacing: 7,
              color: "#D6A878",
            }}
          >
            REALITY · 1%
          </div>
          <div
            style={{
              position: "absolute",
              left: "54%",
              top: "50%",
              transform: "translateY(-50%)",
              textAlign: "left",
              fontFamily: MONO,
              fontSize: 18,
              letterSpacing: 7,
              color: "#B6D2E2",
            }}
          >
            ENDLESS NETWORK · 99%
          </div>
        </AbsoluteFill>
      )}

      {/* PHASE 2: 4 组双世界镜像对位呼吸 */}
      {PAIRS.map((pair, idx) => {
        if (frame < pair.start || frame > pair.end) return null;
        const local = frame - pair.start;
        const total = pair.end - pair.start;
        const fadeIn = interpolate(local, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const fadeOut = interpolate(local, [total - 18, total], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const op = Math.min(fadeIn, fadeOut);
        const p = interpolate(local, [0, total], [0, 1], {
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.sin),
        });
        const scaleL = 1.04 + 0.06 * p;
        const scaleR = 1.10 - 0.06 * p;

        return (
          <AbsoluteFill key={idx} style={{ opacity: op }}>
            {/* 左半屏：现实世界（2.39:1 暗暖胶片裁框 + 微暖对比） */}
            <AbsoluteFill style={{ clipPath: "inset(78px 50.1% 78px 0)" }}>
              <Img
                src={staticFile(pair.leftImg)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "50% 28%",
                  transform: `translateX(${pair.leftShiftX}%) scale(${scaleL.toFixed(4)})`,
                  filter: "contrast(1.06) saturate(0.92) sepia(0.08)",
                }}
              />
              <AbsoluteFill
                style={{
                  background: "linear-gradient(90deg, rgba(8,6,5,0.34) 0%, transparent 32%, rgba(8,6,5,0.22) 100%)",
                }}
              />
            </AbsoluteFill>

            {/* 右半屏：无尽网络（无边框 16:9 临床冷白通透满屏） */}
            <AbsoluteFill style={{ clipPath: "inset(0 0 0 50.1%)" }}>
              <Img
                src={staticFile(pair.rightImg)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "50% 26%",
                  transform: `translateX(${pair.rightShiftX}%) scale(${scaleR.toFixed(4)})`,
                  filter: "contrast(1.04) brightness(1.03) saturate(0.94)",
                }}
              />
              <AbsoluteFill
                style={{
                  background:
                    "linear-gradient(270deg, rgba(6,12,18,0.28) 0%, transparent 32%, rgba(6,12,18,0.18) 100%), linear-gradient(0deg, rgba(5,10,16,0.68) 0%, rgba(5,10,16,0.22) 9%, transparent 18%)",
                }}
              />
            </AbsoluteFill>

            {/* 底部左右极克制对位文字 */}
            <div
              style={{
                position: "absolute",
                right: "52.5%",
                bottom: 28,
                fontFamily: MONO,
                fontSize: 15,
                letterSpacing: 6,
                color: "rgba(226,188,144,0.88)",
                textShadow: "0 1px 10px rgba(0,0,0,0.92)",
              }}
            >
              {pair.leftTag}
            </div>
            <div
              style={{
                position: "absolute",
                left: "52.5%",
                bottom: 28,
                fontFamily: MONO,
                fontSize: 15,
                letterSpacing: 6,
                color: "rgba(218,238,250,0.94)",
                textShadow: "0 1px 12px rgba(4,9,16,0.96), 0 0 24px rgba(4,9,16,0.75)",
              }}
            >
              {pair.rightTag}
            </div>
          </AbsoluteFill>
        );
      })}

      {/* PHASE 3: 边界触碰与碎裂（现实人手 × 数字手） */}
      {touchOp > 0.01 && (
        <AbsoluteFill style={{ opacity: touchOp }}>
          <Img
            src={staticFile("shared/intro/intro_06.jpg")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${touchScale.toFixed(4)})`,
              filter: "contrast(1.08) brightness(0.94)",
            }}
          />
          <AbsoluteFill
            style={{
              boxShadow: "inset 0 0 180px rgba(4,6,9,0.68)",
              pointerEvents: "none",
            }}
          />
          {/* 帧 452 玻璃裂痕从指尖接触点向四周蔓延 */}
          {crackProg > 0.01 && (
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
              <g stroke="#F4FAFF" strokeWidth="1.8" fill="none" opacity={0.85 * (1 - crackProg * 0.25)}>
                <path d="M 960 540 L 890 430 L 835 310 L 790 180" strokeDasharray="520" strokeDashoffset={520 * (1 - crackProg)} />
                <path d="M 960 540 L 1035 450 L 1110 340 L 1185 210" strokeDasharray="520" strokeDashoffset={520 * (1 - crackProg)} />
                <path d="M 960 540 L 870 620 L 760 725 L 650 860" strokeDasharray="520" strokeDashoffset={520 * (1 - crackProg)} />
                <path d="M 960 540 L 1055 615 L 1140 740 L 1245 890" strokeDasharray="520" strokeDashoffset={520 * (1 - crackProg)} />
                <path d="M 960 540 L 795 510 L 640 535" strokeDasharray="360" strokeDashoffset={360 * (1 - crackProg)} />
                <path d="M 960 540 L 1130 560 L 1295 520" strokeDasharray="360" strokeDashoffset={360 * (1 - crackProg)} />
              </g>
            </svg>
          )}
        </AbsoluteFill>
      )}

      {/* 中央垂直微光“边界线”（The Edge） */}
      {edgeLineOp > 0.01 && (
        <div
          style={{
            position: "absolute",
            left: W / 2 - 1,
            top: 0,
            width: 2,
            height: edgeLineH,
            background:
              "linear-gradient(180deg, rgba(182,212,228,0.1) 0%, #EDE2C2 32%, #FFFFFF 50%, #9FC2D6 70%, rgba(166,72,55,0.15) 100%)",
            boxShadow: "0 0 18px rgba(237,226,194,0.55), 0 0 38px rgba(159,194,214,0.32)",
            opacity: edgeLineOp,
            pointerEvents: "none",
            zIndex: 8,
          }}
        />
      )}

      {/* 玻璃裂开一瞬克制微闪 */}
      {crackFlash > 0.01 && (
        <AbsoluteFill
          style={{
            background: "radial-gradient(circle at 50% 50%, rgba(255,250,236,0.92) 0%, rgba(180,214,232,0.28) 45%, transparent 78%)",
            opacity: crackFlash,
            pointerEvents: "none",
            zIndex: 10,
          }}
        />
      )}

      {/* 36 颗缓慢漂浮的冷金碎尘 */}
      {frame >= 456 && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 9 }}>
          {dust.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.col} opacity={d.op} />
          ))}
        </svg>
      )}

      {/* PHASE 4: 极简高贵冷峻主标题《意识的边疆》定格 */}
      {frame >= 510 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: titleIn,
            zIndex: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div
              style={{
                fontFamily: SERIF,
                fontSize: 104,
                fontWeight: 500,
                letterSpacing: titleTrack,
                textIndent: titleTrack,
                backgroundImage: `linear-gradient(108deg, #DCE6EC 0%, #F4EFE2 ${Math.max(5, titleSweep - 14)}%, #FFF8E0 ${titleSweep}%, #CFDCE4 ${Math.min(95, titleSweep + 14)}%, #B9CBD6 100%)`,
                WebkitBackgroundClip: "text",
                color: "transparent",
                filter: "drop-shadow(0 8px 28px rgba(0,0,0,0.85)) drop-shadow(0 0 18px rgba(214,198,156,0.22))",
              }}
            >
              {meta.seriesTitle}
            </div>

            <div
              style={{
                width: axisW,
                height: 1.5,
                background:
                  "linear-gradient(90deg, transparent 0%, rgba(186,120,86,0.75) 28%, #EFE2BE 50%, rgba(154,190,212,0.78) 72%, transparent 100%)",
                margin: "28px 0 24px",
              }}
            />

            <div
              style={{
                fontFamily: MONO,
                fontSize: 20,
                letterSpacing: 11,
                textIndent: 11,
                color: "rgba(218,230,238,0.86)",
                opacity: engOp,
              }}
            >
              {meta.seriesEnglish}
            </div>
            <div
              style={{
                fontFamily: MONO,
                fontSize: 13,
                letterSpacing: 7,
                textIndent: 7,
                color: "rgba(214,198,156,0.58)",
                opacity: engOp,
                marginTop: 14,
              }}
            >
              2157 · REALITY VS ENDLESS NETWORK
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 全局克制暗角 */}
      <AbsoluteFill
        style={{
          boxShadow: "inset 0 0 140px rgba(0,0,0,0.56)",
          pointerEvents: "none",
          zIndex: 15,
        }}
      />
    </AbsoluteFill>
  );
};
