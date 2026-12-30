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
  "shared/intro/intro_01.jpg", // 0: 荒原裂隙穹顶
  "shared/intro/intro_02.jpg", // 1: 神经义眼虹膜
  "shared/intro/intro_03.jpg", // 2: 纯白记忆巨树
  "shared/intro/intro_04.jpg", // 3: 碎镜双面林夏
  "shared/intro/intro_05.jpg", // 4: 联邦黑银监控塔
  "shared/intro/intro_06.jpg", // 5: 人手与数字手触碰的意识边疆
];

type Beat = {
  start: number;
  end: number;
  imgIdx: number;
  altImgIdx: number;
  layout: "full" | "split_diag" | "triptych" | "zoom_punch" | "page_flip";
  code: string;
  accent: string;
};

// 第二幕（帧 135 -> 375，共 240 帧 = 8.0s）：16 拍漫威式高速翻页蒙太奇（先 18 帧 -> 15 帧 -> 12 帧加速）
const MONTAGE_BEATS: Beat[] = [
  { start: 135, end: 153, imgIdx: 1, altImgIdx: 0, layout: "page_flip", code: "NEURAL // IRIS", accent: "#9FB6C3" },
  { start: 153, end: 171, imgIdx: 3, altImgIdx: 2, layout: "split_diag", code: "MIRROR // LAG_0.3S", accent: "#D8EBF5" },
  { start: 171, end: 189, imgIdx: 4, altImgIdx: 5, layout: "zoom_punch", code: "FEDERATION // SPIRE", accent: "#D85C4A" },
  { start: 189, end: 207, imgIdx: 5, altImgIdx: 0, layout: "page_flip", code: "BOUNDARY // CONTACT", accent: "#F0D99C" },
  { start: 207, end: 223, imgIdx: 0, altImgIdx: 3, layout: "triptych", code: "REALITY // 2,000,000", accent: "#C48A5A" },
  { start: 223, end: 239, imgIdx: 2, altImgIdx: 1, layout: "split_diag", code: "ENDLESS // MEMORY_TREE", accent: "#F2E2B6" },
  { start: 239, end: 255, imgIdx: 3, altImgIdx: 4, layout: "page_flip", code: "ANOMALY // DETECTED", accent: "#B8D6E8" },
  { start: 255, end: 271, imgIdx: 4, altImgIdx: 2, layout: "zoom_punch", code: "SURVEILLANCE // LOCK", accent: "#E05246" },
  { start: 271, end: 285, imgIdx: 1, altImgIdx: 5, layout: "split_diag", code: "SYNAPSE // OVERRIDE", accent: "#FFE8A8" },
  { start: 285, end: 299, imgIdx: 5, altImgIdx: 3, layout: "triptych", code: "FRACTURE // LAYER_01", accent: "#9FB6C3" },
  { start: 299, end: 313, imgIdx: 0, altImgIdx: 4, layout: "page_flip", code: "DOME // OUTER_WASTE", accent: "#D6A870" },
  { start: 313, end: 327, imgIdx: 2, altImgIdx: 5, layout: "zoom_punch", code: "UPLOAD // PROTOCOL", accent: "#E6F4FC" },
  { start: 327, end: 339, imgIdx: 3, altImgIdx: 1, layout: "split_diag", code: "MEMORY // PRUNE", accent: "#F0DDA6" },
  { start: 339, end: 351, imgIdx: 4, altImgIdx: 0, layout: "page_flip", code: "TERMINATOR // INIT", accent: "#E05246" },
  { start: 351, end: 363, imgIdx: 1, altImgIdx: 2, layout: "triptych", code: "CONSCIOUSNESS // DRIFT", accent: "#C6DAE6" },
  { start: 363, end: 375, imgIdx: 5, altImgIdx: 3, layout: "zoom_punch", code: "THE EDGE // AWAKEN", accent: "#FFF0C2" },
];

// 第三幕（帧 375 -> 585，共 210 帧 = 7.0s）：6 大核心角色“漫威英雄登场”电影定格连击（每人 35 帧）
type HeroCard = {
  start: number;
  end: number;
  charImg: string;
  charShiftX: number;
  bgIdx: number;
  name: string;
  enName: string;
  role: string;
  accent: string;
  side: "left" | "right";
};

const HERO_CARDS: HeroCard[] = [
  {
    start: 375,
    end: 410,
    charImg: "shared/characters/LINXIA.jpg",
    charShiftX: -12,
    bgIdx: 3,
    name: "林 夏",
    enName: "LIN XIA",
    role: "CONSCIOUSNESS SCULPTOR · 意识雕刻师",
    accent: "#F0DDA6",
    side: "left",
  },
  {
    start: 410,
    end: 445,
    charImg: "shared/characters/LAOTANGMU.jpg",
    charShiftX: 6,
    bgIdx: 0,
    name: "老 汤 姆",
    enName: "OLD TOM",
    role: "THE MENDER · 地面修补者领袖",
    accent: "#D69B66",
    side: "right",
  },
  {
    start: 445,
    end: 480,
    charImg: "shared/characters/CHENGUANG.jpg",
    charShiftX: -17,
    bgIdx: 0,
    name: "晨 光",
    enName: "CHENGUANG",
    role: "SCAVENGER LEAD · 废区外出队长",
    accent: "#DFB87C",
    side: "left",
  },
  {
    start: 480,
    end: 515,
    charImg: "shared/characters/DRCHEN.jpg",
    charShiftX: 18,
    bgIdx: 2,
    name: "陈 守 诚",
    enName: "DR. CHEN",
    role: "THE ARCHITECT · 第一代协议缔造者",
    accent: "#A8C6D8",
    side: "right",
  },
  {
    start: 515,
    end: 550,
    charImg: "shared/characters/PASCAL.jpg",
    charShiftX: -20,
    bgIdx: 1,
    name: "帕 斯 卡",
    enName: "UNIT PASCAL",
    role: "AUTONOMOUS ARCHIVIST · 旧时代机械体",
    accent: "#C8BA98",
    side: "left",
  },
  {
    start: 550,
    end: 585,
    charImg: "shared/characters/HORNE.jpg",
    charShiftX: 18,
    bgIdx: 4,
    name: "联 邦 中 枢",
    enName: "THE FEDERATION",
    role: "HAPPINESS MAINTENANCE · 秩序与回收",
    accent: "#E05B4E",
    side: "right",
  },
];

// 第四幕前段（帧 585 -> 645，共 60 帧 = 2.0s）：6 拍 10 帧极速冲刺连切，最终定格人手与数字手火花触碰！
const SPRINT_BEATS: Beat[] = [
  { start: 585, end: 595, imgIdx: 0, altImgIdx: 1, layout: "zoom_punch", code: "SYNC // 92%", accent: "#D6C69C" },
  { start: 595, end: 605, imgIdx: 2, altImgIdx: 3, layout: "split_diag", code: "SYNC // 95%", accent: "#C6DAE6" },
  { start: 605, end: 615, imgIdx: 4, altImgIdx: 1, layout: "zoom_punch", code: "SYNC // 97%", accent: "#E05246" },
  { start: 615, end: 625, imgIdx: 3, altImgIdx: 5, layout: "split_diag", code: "SYNC // 99%", accent: "#F2E2B6" },
  { start: 625, end: 635, imgIdx: 1, altImgIdx: 0, layout: "triptych", code: "BREACH // IMMINENT", accent: "#FFFFFF" },
  { start: 635, end: 645, imgIdx: 5, altImgIdx: 2, layout: "zoom_punch", code: "THE EDGE // ZERO", accent: "#FFF4C8" },
];

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 30 秒（900 帧 @ 30fps）漫威影业级系列通用史诗片头动画：
 * Act 1 (0-135 帧, 0.0-4.5s)   ：双轨神经心电唤醒 + 光刃破幕 + 现实荒原/无尽圣殿双世界立威
 * Act 2 (135-375 帧, 4.5-12.5s)：16 拍漫威式 3D 翻页/斜切/三联漫画高速蒙太奇风暴
 * Act 3 (375-585 帧, 12.5-19.5s)：6 大核心角色“英雄登场”电影斜切定格连击
 * Act 4 (585-705 帧, 19.5-23.5s)：6 拍极速冲刺连切 + 3D 坍缩意识裂缝 + 帧 694 圣光核爆与 64 颗突触星海
 * Act 5 (705-900 帧, 23.5-30.0s)：漫威级镂空实时流动画面烫金主标题《意识的边疆》6.5 秒王者定格与两轮金属扫光
 */
export const SeriesIntro: React.FC<{ meta: EpisodeMeta }> = ({ meta }) => {
  const frame = useCurrentFrame();

  // ===== ACT 1: 0 - 135 唤醒与双世界定调 =====
  const pulseProgress = interpolate(frame, [2, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bladeFlash = interpolate(frame, [38, 44, 52], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // ===== ACT 2 & ACT 4 前段：翻页蒙太奇 =====
  const activeBeat =
    MONTAGE_BEATS.find((b) => frame >= b.start && frame < b.end) ||
    SPRINT_BEATS.find((b) => frame >= b.start && frame < b.end) ||
    null;

  // ===== ACT 3: 375 - 585 角色英雄登场 =====
  const activeHero = HERO_CARDS.find((h) => frame >= h.start && frame < h.end) || null;

  // ===== ACT 4 后段: 645 - 715 3D 坍缩与意识裂缝核爆 =====
  const collapseP = interpolate(frame, [645, 694], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const collapseScale = interpolate(collapseP, [0, 1], [1.14, 0.14]);
  const collapseRotY = interpolate(collapseP, [0, 1], [0, 62]);
  const collapseOp = interpolate(frame, [645, 688, 697], [1, 0.92, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const riftWidth = interpolate(frame, [666, 694, 718], [0, 24, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const superFlash = interpolate(frame, [690, 695, 714], [0, 0.98, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ===== ACT 5: 702 - 900 漫威级流动画面烫金主标题 6.5 秒王者定格 =====
  const logoIn = interpolate(frame, [702, 730], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const logoScale = interpolate(frame, [702, 888], [1.18, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  // 两轮金属高光斜扫
  const sweep1X = interpolate(frame, [726, 782], [-380, 2280], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sweep2X = interpolate(frame, [806, 862], [-380, 2280], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const engOp = interpolate(frame, [736, 766], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const engTrack = interpolate(frame, [736, 788], [28, 14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lineW = interpolate(frame, [724, 774], [0, 680], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const outroFade = interpolate(frame, [874, 900], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // 镂空主标题内部持续高速切换 6 张世界观大片（每 16 帧切一张 + 持续推进）
  const logoBgIdx = Math.floor(Math.max(0, frame - 696) / 16) % INTRO_IMAGES.length;
  const logoBgScale = 1.06 + ((Math.max(0, frame - 696)) % 16) * 0.011;

  // 64 颗爆发神经突触光粒
  const particles = Array.from({ length: 64 }, (_, i) => {
    const angle = seeded(i * 11 + 1) * Math.PI * 2;
    const speed = 160 + seeded(i * 11 + 2) * 940;
    const t = interpolate(frame, [694, 860], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const px = W / 2 + Math.cos(angle) * speed * t;
    const py = H / 2 + Math.sin(angle) * speed * 0.56 * t;
    const pr = (1.4 + seeded(i * 11 + 3) * 3.4) * (1 - t * 0.42);
    const pop = frame >= 694 ? (1 - t * 0.78) * (0.45 + 0.55 * seeded(i * 11 + 4)) : 0;
    const col = i % 3 === 0 ? "#FFE8A8" : i % 3 === 1 ? "#A8D4EB" : "#FFFFFF";
    return { px, py, pr, pop, col };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#040609", overflow: "hidden", opacity: outroFade }}>
      {/* ===== ACT 1A (0-46): 双轨神经脉冲唤醒 ===== */}
      {frame < 48 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div
            style={{
              position: "absolute",
              top: 420,
              fontFamily: MONO,
              fontSize: 15,
              letterSpacing: 8,
              color: "rgba(159,182,195,0.68)",
              opacity: interpolate(frame, [4, 18, 38, 46], [0, 1, 1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            NEURAL LINK INITIALIZING · 2157
          </div>
          <svg width={W} height={320} viewBox={`0 0 ${W} 320`}>
            <defs>
              <linearGradient id="pulseGrad30" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(159,182,195,0)" />
                <stop offset="40%" stopColor="#9FB6C3" />
                <stop offset="72%" stopColor="#F2DDA2" />
                <stop offset="100%" stopColor="#FFFFFF" />
              </linearGradient>
              <filter id="pulseGlow30">
                <feGaussianBlur stdDeviation="5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path
              d="M 0 160 L 540 160 L 600 160 L 635 124 L 668 210 L 716 36 L 760 282 L 802 132 L 845 160 L 1010 160 L 1050 134 L 1085 196 L 1122 80 L 1165 215 L 1205 160 L 1920 160"
              fill="none"
              stroke="url(#pulseGrad30)"
              strokeWidth="3.5"
              strokeDasharray="2600"
              strokeDashoffset={2600 * (1 - pulseProgress)}
              filter="url(#pulseGlow30)"
            />
          </svg>
        </AbsoluteFill>
      )}

      {/* ===== ACT 1B (45-135): 现实荒原 & 无尽圣殿 双世界史诗立威 ===== */}
      {frame >= 45 && frame < 90 && (
        <WorldEstablish
          img={INTRO_IMAGES[0]}
          localFrame={frame - 45}
          total={45}
          tag="WORLD 01 // REALITY"
          caption="现 实 · 1%"
          accent="#D69B66"
          letterbox={true}
        />
      )}
      {frame >= 90 && frame < 135 && (
        <WorldEstablish
          img={INTRO_IMAGES[2]}
          localFrame={frame - 90}
          total={45}
          tag="WORLD 02 // ENDLESS NETWORK"
          caption="无 尽 网 络 · 99%"
          accent="#A8D4EB"
          letterbox={false}
        />
      )}

      {/* 光刃撕裂闪爆 */}
      {bladeFlash > 0.01 && (
        <AbsoluteFill
          style={{
            background: "linear-gradient(90deg, transparent 40%, rgba(255,244,214,0.95) 50%, transparent 60%)",
            opacity: bladeFlash,
            transform: `scaleX(${1 + bladeFlash * 3.8})`,
            pointerEvents: "none",
          }}
        />
      )}

      {/* ===== ACT 2 & ACT 4A: 漫威式翻页蒙太奇 & 极速冲刺连切 ===== */}
      {activeBeat && (
        <BeatPanel beat={activeBeat} localFrame={frame - activeBeat.start} total={activeBeat.end - activeBeat.start} />
      )}

      {/* ===== ACT 3: 6 大核心角色“漫威英雄登场”电影斜切定格 ===== */}
      {activeHero && (
        <HeroShowcase hero={activeHero} localFrame={frame - activeHero.start} total={activeHero.end - activeHero.start} />
      )}

      {/* ===== ACT 4B (645-700): 3D 透视坍缩吸入中央意识裂缝 ===== */}
      {frame >= 645 && frame <= 700 && (
        <AbsoluteFill
          style={{
            perspective: 1200,
            justifyContent: "center",
            alignItems: "center",
            opacity: collapseOp,
          }}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const delay = i * 3.5;
            const localScale = Math.max(0.05, collapseScale * (1 + i * 0.14) - delay * 0.01);
            const dir = i % 2 === 0 ? 1 : -1;
            const tx = dir * (1 - collapseP) * (130 + i * 65);
            const ty = (i - 2.5) * (1 - collapseP) * 58;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  width: 1460,
                  height: 820,
                  border: "2px solid rgba(242,226,182,0.58)",
                  boxShadow: "0 0 42px rgba(159,182,195,0.34)",
                  transform: `translate(${tx}px, ${ty}px) scale(${localScale}) rotateY(${dir * collapseRotY}deg) skewX(${dir * -6}deg)`,
                  overflow: "hidden",
                  opacity: 0.74,
                }}
              >
                <Img
                  src={staticFile(INTRO_IMAGES[(i + Math.floor((frame - 645) / 5)) % INTRO_IMAGES.length])}
                  style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.18) saturate(1.12)" }}
                />
              </div>
            );
          })}
        </AbsoluteFill>
      )}

      {/* 中央意识裂缝炽光柱 */}
      {riftWidth > 0.2 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
          <div
            style={{
              width: riftWidth,
              height: H * 1.18,
              background:
                "linear-gradient(180deg, transparent 0%, #9FB6C3 18%, #FFFFFF 50%, #F2DDA2 82%, transparent 100%)",
              boxShadow: "0 0 68px 22px rgba(242,221,162,0.82), 0 0 130px 46px rgba(159,182,195,0.52)",
              transform: "rotate(8deg)",
            }}
          />
        </AbsoluteFill>
      )}

      {/* 64 颗爆发神经突触星海 */}
      {frame >= 694 && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {particles.map((pt, idx) => (
            <circle key={idx} cx={pt.px} cy={pt.py} r={pt.pr} fill={pt.col} opacity={pt.pop} />
          ))}
        </svg>
      )}

      {/* ===== ACT 5 (702-900): 漫威级镂空流动画面烫金主标题 6.5s 王者定格 ===== */}
      {frame >= 700 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: logoIn,
          }}
        >
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 72% 46% at 50% 48%, rgba(214,174,104,0.24) 0%, rgba(112,158,184,0.13) 42%, rgba(4,6,9,0.96) 80%)",
            }}
          />

          {/* 极克制流动世界观背景虚影 */}
          <AbsoluteFill style={{ opacity: 0.16 }}>
            <Img
              src={staticFile(INTRO_IMAGES[logoBgIdx])}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${logoBgScale.toFixed(4)})`,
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
            <div
              style={{
                fontFamily: MONO,
                fontSize: 16,
                letterSpacing: 10,
                color: C.gold,
                opacity: engOp * 0.88,
                marginBottom: 22,
                textIndent: 10,
              }}
            >
              ORIGINAL SCI-FI PHILOSOPHICAL SERIES · 2157
            </div>

            <svg width={1680} height={224} viewBox="0 0 1680 224" style={{ overflow: "visible" }}>
              <defs>
                <clipPath id="edgeTitleClip30">
                  <text
                    x="858"
                    y="158"
                    textAnchor="middle"
                    fontFamily={SERIF}
                    fontSize="158"
                    fontWeight="700"
                    letterSpacing="36"
                  >
                    {meta.seriesTitle}
                  </text>
                </clipPath>
                <linearGradient id="goldEdgeStroke30" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFF6D6" />
                  <stop offset="35%" stopColor="#DFC082" />
                  <stop offset="68%" stopColor="#A8C6D8" />
                  <stop offset="100%" stopColor="#FFF2C6" />
                </linearGradient>
                <linearGradient id="sweepLight30" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                  <stop offset="48%" stopColor="rgba(255,248,220,0.88)" />
                  <stop offset="52%" stopColor="rgba(255,255,255,0.96)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
                <filter id="titleDrop30">
                  <feDropShadow dx="0" dy="12" stdDeviation="18" floodColor="#000000" floodOpacity="0.9" />
                  <feDropShadow dx="0" dy="0" stdDeviation="14" floodColor="#D6B46E" floodOpacity="0.36" />
                </filter>
              </defs>

              <text
                x="858"
                y="158"
                textAnchor="middle"
                fontFamily={SERIF}
                fontSize="158"
                fontWeight="700"
                letterSpacing="36"
                fill="#141920"
                filter="url(#titleDrop30)"
              >
                {meta.seriesTitle}
              </text>

              <g clipPath="url(#edgeTitleClip30)">
                <image
                  href={staticFile(INTRO_IMAGES[logoBgIdx])}
                  x={-80}
                  y={-180}
                  width={1840}
                  height={680}
                  preserveAspectRatio="xMidYMid slice"
                  style={{ filter: "brightness(1.38) contrast(1.24) saturate(1.3)" }}
                />
                <rect x="0" y="0" width="1680" height="224" fill="url(#goldEdgeStroke30)" opacity="0.32" />
                <rect
                  x={sweep1X - 380}
                  y="-60"
                  width="240"
                  height="340"
                  fill="url(#sweepLight30)"
                  transform="skewX(-24)"
                />
                <rect
                  x={sweep2X - 380}
                  y="-60"
                  width="220"
                  height="340"
                  fill="url(#sweepLight30)"
                  transform="skewX(-24)"
                  opacity="0.72"
                />
              </g>

              <text
                x="858"
                y="158"
                textAnchor="middle"
                fontFamily={SERIF}
                fontSize="158"
                fontWeight="700"
                letterSpacing="36"
                fill="none"
                stroke="url(#goldEdgeStroke30)"
                strokeWidth="2.8"
              >
                {meta.seriesTitle}
              </text>
            </svg>

            <div
              style={{
                width: lineW,
                height: 2,
                background:
                  "linear-gradient(90deg, transparent 0%, #A64837 22%, #F2DDA2 50%, #9FB6C3 78%, transparent 100%)",
                boxShadow: "0 0 20px rgba(242,221,162,0.55)",
                margin: "20px 0 24px",
              }}
            />

            <div
              style={{
                fontFamily: SANS,
                fontSize: 25,
                fontWeight: 600,
                letterSpacing: engTrack,
                color: "#E8EFF4",
                opacity: engOp,
                textIndent: engTrack,
                textShadow: "0 0 24px rgba(159,182,195,0.48)",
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

      {/* 全程电影扫描微纹与暗角 */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, rgba(255,255,255,0.028) 0px, rgba(255,255,255,0.028) 1px, transparent 1px, transparent 4px)",
          boxShadow: "inset 0 0 165px rgba(0,0,0,0.62)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

const WorldEstablish: React.FC<{
  img: string;
  localFrame: number;
  total: number;
  tag: string;
  caption: string;
  accent: string;
  letterbox: boolean;
}> = ({ img, localFrame, total, tag, caption, accent, letterbox }) => {
  const p = interpolate(localFrame, [0, total], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(p, [0, 1], [1.14, 1.03], { easing: Easing.out(Easing.cubic) });
  const op = Math.min(
    interpolate(localFrame, [0, 6], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(localFrame, [total - 5, total], [1, 0.2], { extrapolateLeft: "clamp" }),
  );
  const txtOp = interpolate(localFrame, [6, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const slideY = interpolate(localFrame, [6, 20], [18, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ opacity: op, overflow: "hidden" }}>
      <Img
        src={staticFile(img)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale.toFixed(4)})`,
          filter: "contrast(1.12) brightness(0.86)",
        }}
      />
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, rgba(4,6,9,0.45) 0%, rgba(4,6,9,0.12) 45%, rgba(4,6,9,0.68) 100%)",
        }}
      />
      {letterbox && (
        <>
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 84, backgroundColor: "#040608" }} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 84, backgroundColor: "#040608" }} />
        </>
      )}
      <div
        style={{
          position: "absolute",
          left: 88,
          bottom: letterbox ? 118 : 96,
          opacity: txtOp,
          transform: `translateY(${slideY}px)`,
        }}
      >
        <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 6, color: accent, marginBottom: 10 }}>{tag}</div>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 54,
            fontWeight: 600,
            letterSpacing: 14,
            color: C.coldWhite,
            textShadow: "0 4px 24px rgba(0,0,0,0.85)",
          }}
        >
          {caption}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const HeroShowcase: React.FC<{ hero: HeroCard; localFrame: number; total: number }> = ({ hero, localFrame, total }) => {
  const p = interpolate(localFrame, [0, total], [0, 1], { extrapolateRight: "clamp" });
  const isLeft = hero.side === "left";
  const charScale = interpolate(p, [0, 1], [1.14, 1.03], { easing: Easing.out(Easing.cubic) });
  const bgScale = interpolate(p, [0, 1], [1.05, 1.13]);
  const textSlide = interpolate(localFrame, [2, 14], [isLeft ? 36 : -36, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const textOp = interpolate(localFrame, [2, 11], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const hitFlash = localFrame < 2 ? 0.35 : 0;

  const charClip = isLeft
    ? "polygon(0 0, 59% 0, 48% 100%, 0 100%)"
    : "polygon(52% 0, 100% 0, 100% 100%, 41% 100%)";

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070B", overflow: "hidden" }}>
      {/* 世界观暗调流动底图 */}
      <AbsoluteFill>
        <Img
          src={staticFile(INTRO_IMAGES[hero.bgIdx])}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${bgScale.toFixed(4)})`,
            filter: "brightness(0.32) contrast(1.25) saturate(0.75) blur(2px)",
          }}
        />
      </AbsoluteFill>

      {/* 漫威式斜切角色半身大图 */}
      <AbsoluteFill style={{ clipPath: charClip }}>
        <Img
          src={staticFile(hero.charImg)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "50% 24%",
            transform: `translateX(${hero.charShiftX}%) scale(${(charScale + 0.04).toFixed(4)})`,
            filter: "contrast(1.08) saturate(1.06)",
          }}
        />
        <AbsoluteFill
          style={{
            background: `linear-gradient(${isLeft ? "90deg" : "270deg"}, transparent 55%, rgba(6,10,14,0.45) 100%)`,
          }}
        />
      </AbsoluteFill>

      {/* 斜切金属光刃分割线 */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <line
          x1={isLeft ? W * 0.59 : W * 0.52}
          y1={0}
          x2={isLeft ? W * 0.48 : W * 0.41}
          y2={H}
          stroke={hero.accent}
          strokeWidth="5"
          opacity="0.92"
        />
      </svg>

      {/* 角色大字代号印章 */}
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: isLeft ? "58%" : "8%",
          width: "36%",
          transform: `translateY(-50%) translateX(${textSlide}px)`,
          opacity: textOp,
          display: "flex",
          flexDirection: "column",
          alignItems: isLeft ? "flex-start" : "flex-end",
          textAlign: isLeft ? "left" : "right",
        }}
      >
        <div
          style={{
            fontFamily: MONO,
            fontSize: 18,
            letterSpacing: 8,
            color: hero.accent,
            marginBottom: 14,
          }}
        >
          {hero.enName}
        </div>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 88,
            fontWeight: 700,
            letterSpacing: 16,
            color: C.coldWhite,
            textShadow: "0 8px 30px rgba(0,0,0,0.88)",
            lineHeight: 1.1,
          }}
        >
          {hero.name}
        </div>
        <div
          style={{
            width: 180,
            height: 2,
            background: `linear-gradient(${isLeft ? "90deg" : "270deg"}, ${hero.accent}, transparent)`,
            margin: "22px 0 18px",
          }}
        />
        <div
          style={{
            fontFamily: SANS,
            fontSize: 21,
            letterSpacing: 4,
            color: "#C6D6E0",
            opacity: 0.92,
          }}
        >
          {hero.role}
        </div>
      </div>

      {hitFlash > 0 && (
        <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: hitFlash, pointerEvents: "none" }} />
      )}
    </AbsoluteFill>
  );
};

const BeatPanel: React.FC<{ beat: Beat; localFrame: number; total: number }> = ({ beat, localFrame, total }) => {
  const p = interpolate(localFrame, [0, total], [0, 1], { extrapolateRight: "clamp" });
  const punchScale =
    beat.layout === "zoom_punch"
      ? interpolate(p, [0, 1], [1.24, 1.04], { easing: Easing.out(Easing.cubic) })
      : interpolate(p, [0, 1], [1.04, 1.16]);
  const hitFlash = localFrame < 2 ? 0.3 : 0;
  const rgbShift = localFrame < 3 ? (3 - localFrame) * 6 : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#06080B", overflow: "hidden" }}>
      {beat.layout === "page_flip" ? (
        /* 漫威招牌：3D 漫画书页翻页透视切入 */
        <AbsoluteFill style={{ perspective: 1400, justifyContent: "center", alignItems: "center" }}>
          <AbsoluteFill style={{ opacity: 0.4 }}>
            <Img
              src={staticFile(INTRO_IMAGES[beat.altImgIdx])}
              style={{ width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.55) blur(3px)" }}
            />
          </AbsoluteFill>
          <div
            style={{
              width: "100%",
              height: "100%",
              transformOrigin: "left center",
              transform: `rotateY(${interpolate(p, [0, 0.35, 1], [-22, 0, 4], {
                easing: Easing.out(Easing.cubic),
              })}deg) scale(${interpolate(p, [0, 1], [1.12, 1.04])})`,
              boxShadow: "24px 0 60px rgba(0,0,0,0.85)",
              borderRight: `3px solid ${beat.accent}`,
              overflow: "hidden",
            }}
          >
            <Img
              src={staticFile(INTRO_IMAGES[beat.imgIdx])}
              style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.16) saturate(1.1)" }}
            />
          </div>
        </AbsoluteFill>
      ) : beat.layout === "full" || beat.layout === "zoom_punch" ? (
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
          <AbsoluteFill style={{ clipPath: "polygon(0 0, 58% 0, 46% 100%, 0 100%)" }}>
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
          <AbsoluteFill style={{ clipPath: "polygon(59.2% 0, 100% 0, 100% 100%, 47.2% 100%)" }}>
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
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
            <line x1={W * 0.586} y1={0} x2={W * 0.466} y2={H} stroke={beat.accent} strokeWidth="4" opacity="0.88" />
          </svg>
        </>
      ) : (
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

      {hitFlash > 0 && (
        <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: hitFlash, pointerEvents: "none" }} />
      )}
    </AbsoluteFill>
  );
};
