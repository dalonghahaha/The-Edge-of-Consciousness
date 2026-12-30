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

const INTRO_IMAGES = [
  "shared/intro/intro_01.jpg",
  "shared/intro/intro_02.jpg",
  "shared/intro/intro_03.jpg",
  "shared/intro/intro_04.jpg",
  "shared/intro/intro_05.jpg",
  "shared/intro/intro_06.jpg",
];

// 12 个高速漫威式翻页节拍（帧 36 -> 180，共 144 帧，越往后节奏越快！）
type Beat = {
  start: number;
  end: number;
  imgIdx: number;
  altImgIdx: number;
  layout: "full" | "split_diag" | "triptych" | "zoom_punch";
  code: string;
  accent: string;
};

const BEATS: Beat[] = [
  { start: 36, end: 50, imgIdx: 0, altImgIdx: 1, layout: "full", code: "SYNC // 2157.01", accent: "#D6C69C" },
  { start: 50, end: 64, imgIdx: 1, altImgIdx: 2, layout: "zoom_punch", code: "NEURAL // IRIS", accent: "#9FB6C3" },
  { start: 64, end: 78, imgIdx: 2, altImgIdx: 3, layout: "split_diag", code: "ENDLESS // TREE", accent: "#F2E2B6" },
  { start: 78, end: 92, imgIdx: 3, altImgIdx: 4, layout: "full", code: "MIRROR // LAG_0.3S", accent: "#C6DAE6" },
  { start: 92, end: 105, imgIdx: 4, altImgIdx: 5, layout: "split_diag", code: "FEDERATION // HUB", accent: "#D85C4A" },
  { start: 105, end: 118, imgIdx: 5, altImgIdx: 0, layout: "zoom_punch", code: "BOUNDARY // CONTACT", accent: "#E6C98A" },
  { start: 118, end: 130, imgIdx: 0, altImgIdx: 3, layout: "triptych", code: "REALITY // RUST", accent: "#C48A5A" },
  { start: 130, end: 141, imgIdx: 2, altImgIdx: 4, layout: "split_diag", code: "MEMORY // PRUNE", accent: "#A8C6D8" },
  { start: 141, end: 151, imgIdx: 1, altImgIdx: 5, layout: "zoom_punch", code: "CONSCIOUSNESS // LOCK", accent: "#F0DDA6" },
  { start: 151, end: 161, imgIdx: 4, altImgIdx: 1, layout: "triptych", code: "PROTOCOL // TERMINATOR", accent: "#E05246" },
  { start: 161, end: 170, imgIdx: 3, altImgIdx: 2, layout: "split_diag", code: "FRACTURE // DETECTED", accent: "#D8EBF5" },
  { start: 170, end: 180, imgIdx: 5, altImgIdx: 0, layout: "zoom_punch", code: "THE EDGE // BREACH", accent: "#FFF0C2" },
];

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 12 秒（360 帧）漫威级系列通用片头动画：
 * 0-36 帧：深黑幕心电/神经脉冲唤醒 + 光刃撕裂
 * 36-180 帧：12 拍漫威式斜切分镜高速翻页蒙太奇 + 故障色差 + 金属格框
 * 180-248 帧：3D 透视坍缩进“意识裂缝（The Edge）” + 帧 226 圣光爆发 + 48 颗突触粒子
 * 248-345 帧：漫威式“内部实时流动画面”镂空烫金主标题《意识的边疆》 + 金属扫光
 * 345-360 帧：余韵收黑，无缝切入当集片头卡
 */
export const SeriesIntro: React.FC<{ meta: EpisodeMeta }> = ({ meta }) => {
  const frame = useCurrentFrame();

  // ===== PHASE 1: 0 - 36 神经脉冲唤醒 =====
  const pulseProgress = interpolate(frame, [2, 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bladeFlash = interpolate(frame, [27, 32, 37], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // ===== PHASE 2: 36 - 180 漫威高速翻页蒙太奇 =====
  const activeBeat = BEATS.find((b) => frame >= b.start && frame < b.end) || null;

  // ===== PHASE 3: 180 - 248 3D 坍缩与意识裂缝爆发 =====
  const collapseP = interpolate(frame, [180, 226], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const collapseScale = interpolate(collapseP, [0, 1], [1.12, 0.16]);
  const collapseRotY = interpolate(collapseP, [0, 1], [0, 58]);
  const collapseOp = interpolate(frame, [180, 220, 228], [1, 0.9, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const riftWidth = interpolate(frame, [202, 226, 248], [0, 18, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const superFlash = interpolate(frame, [222, 227, 244], [0, 0.96, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ===== PHASE 4: 248 - 360 漫威式流动画面烫金主标题 =====
  const logoIn = interpolate(frame, [236, 260], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const logoScale = interpolate(frame, [236, 350], [1.16, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const sweepX = interpolate(frame, [258, 306], [-360, 2280], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const engOp = interpolate(frame, [264, 286], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const engTrack = interpolate(frame, [264, 298], [26, 13], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lineW = interpolate(frame, [254, 292], [0, 620], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const outroFade = interpolate(frame, [342, 360], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // 镂空 LOGO 内流动画面（每 14 帧切换一张大片 + 持续推进）
  const logoBgIdx = Math.floor(Math.max(0, frame - 230) / 14) % INTRO_IMAGES.length;
  const logoBgScale = 1.08 + ((frame - 230) % 14) * 0.012;

  // 48 颗神经突触爆发粒子
  const particles = Array.from({ length: 48 }, (_, i) => {
    const angle = seeded(i * 11 + 1) * Math.PI * 2;
    const speed = 180 + seeded(i * 11 + 2) * 860;
    const t = interpolate(frame, [226, 330], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const px = W / 2 + Math.cos(angle) * speed * t;
    const py = H / 2 + Math.sin(angle) * speed * 0.58 * t;
    const pr = (1.5 + seeded(i * 11 + 3) * 3.2) * (1 - t * 0.45);
    const pop = frame >= 226 ? (1 - t * 0.82) * (0.45 + 0.55 * seeded(i * 11 + 4)) : 0;
    const col = i % 3 === 0 ? "#FFE8A8" : i % 3 === 1 ? "#A8D4EB" : "#FFFFFF";
    return { px, py, pr, pop, col };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#040609", overflow: "hidden", opacity: outroFade }}>
      {/* PHASE 1: 心电神经脉冲唤醒 */}
      {frame < 40 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <svg width={W} height={320} viewBox={`0 0 ${W} 320`}>
            <defs>
              <linearGradient id="pulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(159,182,195,0)" />
                <stop offset="45%" stopColor="#9FB6C3" />
                <stop offset="75%" stopColor="#F2DDA2" />
                <stop offset="100%" stopColor="#FFFFFF" />
              </linearGradient>
              <filter id="pulseGlow">
                <feGaussianBlur stdDeviation="5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path
              d="M 0 160 L 640 160 L 700 160 L 735 128 L 765 205 L 810 42 L 855 276 L 895 135 L 935 160 L 1060 160 L 1095 142 L 1125 186 L 1155 96 L 1190 160 L 1920 160"
              fill="none"
              stroke="url(#pulseGrad)"
              strokeWidth="3.5"
              strokeDasharray="2400"
              strokeDashoffset={2400 * (1 - pulseProgress)}
              filter="url(#pulseGlow)"
            />
          </svg>
          {bladeFlash > 0 && (
            <AbsoluteFill
              style={{
                background:
                  "linear-gradient(90deg, transparent 42%, rgba(255,244,214,0.92) 50%, transparent 58%)",
                opacity: bladeFlash,
                transform: `scaleX(${1 + bladeFlash * 3.5})`,
              }}
            />
          )}
        </AbsoluteFill>
      )}

      {/* PHASE 2: 漫威式 12 拍高速漫画分镜翻页蒙太奇 */}
      {activeBeat && (
        <BeatPanel beat={activeBeat} localFrame={frame - activeBeat.start} total={activeBeat.end - activeBeat.start} />
      )}

      {/* PHASE 3: 3D 坍缩吸入中央意识裂缝 */}
      {frame >= 180 && frame <= 232 && (
        <AbsoluteFill
          style={{
            perspective: 1200,
            justifyContent: "center",
            alignItems: "center",
            opacity: collapseOp,
          }}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const delay = i * 4;
            const localScale = Math.max(0.05, collapseScale * (1 + i * 0.14) - delay * 0.01);
            const dir = i % 2 === 0 ? 1 : -1;
            const tx = dir * (1 - collapseP) * (120 + i * 65);
            const ty = (i - 2.5) * (1 - collapseP) * 55;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  width: 1440,
                  height: 810,
                  border: "2px solid rgba(242,226,182,0.55)",
                  boxShadow: "0 0 40px rgba(159,182,195,0.3)",
                  transform: `translate(${tx}px, ${ty}px) scale(${localScale}) rotateY(${dir * collapseRotY}deg) skewX(${dir * -6}deg)`,
                  overflow: "hidden",
                  opacity: 0.72,
                }}
              >
                <Img
                  src={staticFile(INTRO_IMAGES[(i + Math.floor((frame - 180) / 5)) % INTRO_IMAGES.length])}
                  style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.18) saturate(1.1)" }}
                />
              </div>
            );
          })}
        </AbsoluteFill>
      )}

      {/* 中央意识裂缝光柱 */}
      {riftWidth > 0.2 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
          <div
            style={{
              width: riftWidth,
              height: H * 1.15,
              background:
                "linear-gradient(180deg, transparent 0%, #9FB6C3 20%, #FFFFFF 50%, #F2DDA2 80%, transparent 100%)",
              boxShadow: "0 0 60px 18px rgba(242,221,162,0.75), 0 0 120px 40px rgba(159,182,195,0.45)",
              transform: "rotate(8deg)",
            }}
          />
        </AbsoluteFill>
      )}

      {/* 爆发神经突触粒子 */}
      {frame >= 226 && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {particles.map((pt, idx) => (
            <circle key={idx} cx={pt.px} cy={pt.py} r={pt.pr} fill={pt.col} opacity={pt.pop} />
          ))}
        </svg>
      )}

      {/* PHASE 4: 漫威级镂空流动画面烫金主标题 */}
      {frame >= 234 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: logoIn,
          }}
        >
          {/* 史诗深空背光光晕 */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 68% 42% at 50% 48%, rgba(214,174,104,0.22) 0%, rgba(112,158,184,0.12) 42%, rgba(4,6,9,0.96) 80%)",
            }}
          />

          {/* 极克制背景星网微影 */}
          <AbsoluteFill style={{ opacity: 0.14 }}>
            <Img
              src={staticFile(INTRO_IMAGES[logoBgIdx])}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${logoBgScale})`,
                filter: "blur(6px) contrast(1.25)",
              }}
            />
          </AbsoluteFill>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              transform: `scale(${logoScale.toFixed(4)})`,
              position: "relative",
              zIndex: 4,
            }}
          >
            {/* 顶部品牌标签 */}
            <div
              style={{
                fontFamily: MONO,
                fontSize: 15,
                letterSpacing: 9,
                color: C.gold,
                opacity: engOp * 0.85,
                marginBottom: 22,
                textIndent: 9,
              }}
            >
              ORIGINAL SCI-FI ANIMATED SERIES · 2157
            </div>

            {/* 漫威精髓：SVG 镂空超大标题，文字内部实时高速流动播放 6 张世界观大片 + 金属描边 + 扫光 */}
            <svg width={1640} height={220} viewBox="0 0 1640 220" style={{ overflow: "visible" }}>
              <defs>
                <clipPath id="edgeTitleClip">
                  <text
                    x="838"
                    y="156"
                    textAnchor="middle"
                    fontFamily={SERIF}
                    fontSize="154"
                    fontWeight="700"
                    letterSpacing="36"
                  >
                    {meta.seriesTitle}
                  </text>
                </clipPath>
                <linearGradient id="goldEdgeStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFF6D6" />
                  <stop offset="35%" stopColor="#DFC082" />
                  <stop offset="68%" stopColor="#A8C6D8" />
                  <stop offset="100%" stopColor="#FFF2C6" />
                </linearGradient>
                <linearGradient id="sweepLight" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                  <stop offset="48%" stopColor="rgba(255,248,220,0.88)" />
                  <stop offset="52%" stopColor="rgba(255,255,255,0.95)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
                <filter id="titleDrop">
                  <feDropShadow dx="0" dy="10" stdDeviation="16" floodColor="#000000" floodOpacity="0.88" />
                  <feDropShadow dx="0" dy="0" stdDeviation="12" floodColor="#D6B46E" floodOpacity="0.34" />
                </filter>
              </defs>

              {/* 底层光影投影 */}
              <text
                x="838"
                y="156"
                textAnchor="middle"
                fontFamily={SERIF}
                fontSize="154"
                fontWeight="700"
                letterSpacing="36"
                fill="#141920"
                filter="url(#titleDrop)"
              >
                {meta.seriesTitle}
              </text>

              {/* 文字内部实时流动的片头漫画大片 */}
              <g clipPath="url(#edgeTitleClip)">
                <image
                  href={staticFile(INTRO_IMAGES[logoBgIdx])}
                  x={-80}
                  y={-180}
                  width={1800}
                  height={660}
                  preserveAspectRatio="xMidYMid slice"
                  style={{ filter: "brightness(1.36) contrast(1.24) saturate(1.3)" }}
                />
                {/* 淡淡烫金叠加保证字形饱满高对比 */}
                <rect x="0" y="0" width="1640" height="220" fill="url(#goldEdgeStroke)" opacity="0.32" />
                {/* 锐利斜向金属高光扫过字体 */}
                <rect
                  x={sweepX - 380}
                  y="-60"
                  width="240"
                  height="340"
                  fill="url(#sweepLight)"
                  transform="skewX(-24)"
                />
              </g>

              {/* 金属烫金锐利外描边 */}
              <text
                x="838"
                y="156"
                textAnchor="middle"
                fontFamily={SERIF}
                fontSize="154"
                fontWeight="700"
                letterSpacing="36"
                fill="none"
                stroke="url(#goldEdgeStroke)"
                strokeWidth="2.6"
              >
                {meta.seriesTitle}
              </text>
            </svg>

            {/* 能量分裂线 */}
            <div
              style={{
                width: lineW,
                height: 2,
                background:
                  "linear-gradient(90deg, transparent 0%, #A64837 22%, #F2DDA2 50%, #9FB6C3 78%, transparent 100%)",
                boxShadow: "0 0 18px rgba(242,221,162,0.5)",
                margin: "18px 0 24px",
              }}
            />

            {/* 英文主标 */}
            <div
              style={{
                fontFamily: SANS,
                fontSize: 24,
                fontWeight: 600,
                letterSpacing: engTrack,
                color: "#E8EFF4",
                opacity: engOp,
                textIndent: engTrack,
                textShadow: "0 0 22px rgba(159,182,195,0.45)",
              }}
            >
              {meta.seriesEnglish}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 圣光爆发全屏白闪 */}
      {superFlash > 0.01 && (
        <AbsoluteFill
          style={{
            background: "radial-gradient(circle at 50% 50%, #FFFFFF 0%, #FFF3D4 48%, #9FB6C3 100%)",
            opacity: superFlash,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 全程极克制电影扫描微纹与暗角 */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)",
          boxShadow: "inset 0 0 160px rgba(0,0,0,0.62)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

const BeatPanel: React.FC<{ beat: Beat; localFrame: number; total: number }> = ({ beat, localFrame, total }) => {
  const p = interpolate(localFrame, [0, total], [0, 1], { extrapolateRight: "clamp" });
  const punchScale =
    beat.layout === "zoom_punch"
      ? interpolate(p, [0, 1], [1.22, 1.04], { easing: Easing.out(Easing.cubic) })
      : interpolate(p, [0, 1], [1.04, 1.15]);
  const hitFlash = localFrame < 2 ? 0.32 : 0;
  const rgbShift = localFrame < 3 ? (3 - localFrame) * 6 : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#06080B", overflow: "hidden" }}>
      {/* 主图 */}
      {beat.layout === "full" || beat.layout === "zoom_punch" ? (
        <AbsoluteFill>
          <Img
            src={staticFile(INTRO_IMAGES[beat.imgIdx])}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${punchScale.toFixed(4)})`,
              filter: "contrast(1.14) saturate(1.08)",
            }}
          />
          {rgbShift > 0 && (
            <Img
              src={staticFile(INTRO_IMAGES[beat.imgIdx])}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${punchScale.toFixed(4)}) translateX(${rgbShift}px)`,
                opacity: 0.42,
                mixBlendMode: "screen",
                filter: "hue-rotate(150deg) contrast(1.4)",
              }}
            />
          )}
        </AbsoluteFill>
      ) : beat.layout === "split_diag" ? (
        <>
          {/* 漫威式斜切双格分镜 */}
          <AbsoluteFill
            style={{
              clipPath: "polygon(0 0, 58% 0, 46% 100%, 0 100%)",
            }}
          >
            <Img
              src={staticFile(INTRO_IMAGES[beat.imgIdx])}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${(1.06 + p * 0.1).toFixed(4)}) translateX(${interpolate(p, [0, 1], [-2, 1])}%)`,
                filter: "contrast(1.15)",
              }}
            />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              clipPath: "polygon(59.2% 0, 100% 0, 100% 100%, 47.2% 100%)",
            }}
          >
            <Img
              src={staticFile(INTRO_IMAGES[beat.altImgIdx])}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${(1.16 - p * 0.1).toFixed(4)}) translateX(${interpolate(p, [0, 1], [2, -1])}%)`,
                filter: "contrast(1.18)",
              }}
            />
          </AbsoluteFill>
          {/* 斜切金属分割光条 */}
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
            <line
              x1={W * 0.586}
              y1={0}
              x2={W * 0.466}
              y2={H}
              stroke={beat.accent}
              strokeWidth="4"
              opacity="0.88"
            />
          </svg>
        </>
      ) : (
        /* 三联漫画宽银幕分格 */
        <AbsoluteFill style={{ flexDirection: "row", display: "flex", gap: 10, padding: "70px 28px", backgroundColor: "#040608" }}>
          {[beat.imgIdx, beat.altImgIdx, (beat.imgIdx + 2) % INTRO_IMAGES.length].map((idx, col) => (
            <div
              key={col}
              style={{
                flex: 1,
                height: "100%",
                overflow: "hidden",
                border: `1.5px solid ${col === 1 ? beat.accent : "rgba(255,255,255,0.22)"}`,
                transform: `translateY(${(col - 1) * interpolate(p, [0, 1], [22, -10])}px)`,
              }}
            >
              <Img
                src={staticFile(INTRO_IMAGES[idx])}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transform: `scale(${(1.12 + col * 0.04 + p * 0.08).toFixed(4)})`,
                  filter: col === 1 ? "contrast(1.2)" : "brightness(0.8) contrast(1.1)",
                }}
              />
            </div>
          ))}
        </AbsoluteFill>
      )}

      {/* 极克制赛博时间码与边框细节 */}
      <div
        style={{
          position: "absolute",
          top: 38,
          right: 48,
          fontFamily: MONO,
          fontSize: 16,
          letterSpacing: 4,
          color: beat.accent,
          backgroundColor: "rgba(6,10,14,0.68)",
          padding: "5px 14px",
          borderRight: `3px solid ${beat.accent}`,
        }}
      >
        {beat.code}
      </div>

      {/* 切拍快门闪光 */}
      {hitFlash > 0 && (
        <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: hitFlash, pointerEvents: "none" }} />
      )}
    </AbsoluteFill>
  );
};
