import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ChapterOverlay } from "./Cards";
import { LocationStamp, SubtitleBand } from "./Overlays";
import { C, H, MONO, W } from "./tokens";
import type { PanelInsetSpec, Scene } from "./types";

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const shotUrl = (filename: string) => staticFile(`current/shots/${filename}`);

/**
 * 35mm 胶片细微动态颗粒（仅用于现实世界 reality）
 */
const FilmGrainLayer: React.FC<{ frame: number }> = ({ frame }) => {
  const ox = Math.round(seeded(frame * 3.1 + 1) * 140) - 70;
  const oy = Math.round(seeded(frame * 5.7 + 2) * 140) - 70;
  return (
    <svg
      width={W + 160}
      height={H + 160}
      style={{
        position: "absolute",
        left: -80 + ox,
        top: -80 + oy,
        opacity: 0.055,
        mixBlendMode: "overlay",
        pointerEvents: "none",
      }}
    >
      <filter id="filmGrainNoise">
        <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" seed={frame % 17} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#filmGrainNoise)" />
    </svg>
  );
};

/**
 * 双世界画幅语言：reality 2.39:1 宽银幕电影黑边 vs network 满屏 16:9
 */
const WorldLetterbox: React.FC<{
  world: "reality" | "network";
  prevWorld?: "reality" | "network";
  frame: number;
}> = ({ world, prevWorld, frame }) => {
  const targetH = world === "reality" ? 78 : 0;
  const startH = prevWorld ? (prevWorld === "reality" ? 78 : 0) : targetH;
  const barH =
    startH === targetH
      ? targetH
      : interpolate(frame, [0, 20], [startH, targetH], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.cubic),
        });
  if (barH <= 0.5) return null;

  return (
    <>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: barH, backgroundColor: "#040608", zIndex: 10, pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: barH, backgroundColor: "#040608", zIndex: 10, pointerEvents: "none" }} />
    </>
  );
};

/**
 * 漫剧感局部特写分格弹入（Panel Cut-in）：
 * 在长对峙或情绪爆发镜中，从画面一侧斜切滑入一条局部高对比特写漫画格，零新增生图显著拉升视觉节奏！
 */
const PanelInsetOverlay: React.FC<{
  spec: PanelInsetSpec;
  image: string;
  world: "reality" | "network";
  frame: number;
  durationInFrames: number;
}> = ({ spec, image, world, frame, durationInFrames }) => {
  const stF = Math.round((spec.startRatio ?? 0.34) * durationInFrames);
  const edF = Math.round((spec.endRatio ?? 0.86) * durationInFrames);
  if (frame < stF || frame > edF) return null;

  const isRight = (spec.side ?? "right") === "right";
  const enter = interpolate(frame, [stF, stF + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const exit = interpolate(frame, [edF - 10, edF], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const vis = Math.min(enter, exit);
  const slideX = (1 - enter) * (isRight ? 120 : -120);
  const p = interpolate(frame, [stF, edF], [0, 1], { extrapolateRight: "clamp" });
  const zoom = (spec.zoom ?? 1.55) + p * 0.10;
  const ox = spec.originX ?? 50;
  const oy = spec.originY ?? 38;
  const accent = world === "network" ? C.mistBlue : C.gold;
  const topOffset = world === "reality" ? 118 : 74;
  const panelW = 460;
  const panelH = world === "reality" ? 650 : 720;

  // 精确坐标居中算法：保证原图 (ox%, oy%) 精准落在漫画分格正中央，且永不露黑边
  const imgH = panelH * zoom;
  const imgW = imgH * (W / H);
  const rawLeft = panelW / 2 - (ox / 100) * imgW;
  const rawTop = panelH / 2 - (oy / 100) * imgH;
  const imgLeft = Math.min(0, Math.max(panelW - imgW, rawLeft));
  const imgTop = Math.min(0, Math.max(panelH - imgH, rawTop));

  return (
    <div
      style={{
        position: "absolute",
        top: topOffset,
        ...(isRight ? { right: 54 } : { left: 54 }),
        width: panelW,
        height: panelH,
        opacity: vis,
        transform: `translateX(${slideX}px)`,
        border: `2px solid ${accent}aa`,
        boxShadow: "0 18px 54px rgba(0,0,0,0.78), 0 0 24px rgba(0,0,0,0.5)",
        overflow: "hidden",
        backgroundColor: "#06080B",
        zIndex: 11,
        pointerEvents: "none",
      }}
    >
      <Img
        src={shotUrl(image)}
        style={{
          position: "absolute",
          left: imgLeft,
          top: imgTop,
          width: imgW,
          height: imgH,
          maxWidth: "none",
          maxHeight: "none",
          filter: "contrast(1.10) brightness(1.03)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow: "inset 0 0 42px rgba(0,0,0,0.45)",
        }}
      />
      {spec.label && (
        <div
          style={{
            position: "absolute",
            top: 14,
            left: 14,
            padding: "4px 12px",
            backgroundColor: "rgba(8,12,16,0.78)",
            borderLeft: `2px solid ${accent}`,
            fontFamily: MONO,
            fontSize: 13,
            letterSpacing: 3,
            color: accent,
          }}
        >
          {spec.label}
        </div>
      )}
    </div>
  );
};

const AmbientParticles: React.FC<{
  world: "reality" | "network";
  frame: number;
  seedOffset: number;
  count?: number;
}> = ({ world, frame, seedOffset, count = 18 }) => {
  const isNet = world === "network";
  const items = Array.from({ length: count }, (_, i) => {
    const s = seedOffset * 100 + i * 7.13;
    const baseX = seeded(s + 1) * W;
    const baseY = seeded(s + 2) * H;
    const speedY = isNet ? -(0.4 + seeded(s + 3) * 0.65) : 0.16 + seeded(s + 3) * 0.28;
    const speedX = isNet ? (seeded(s + 4) - 0.5) * 0.35 : 0.42 + seeded(s + 4) * 0.55;
    const r = isNet ? 1.5 + seeded(s + 5) * 2.2 : 1.3 + seeded(s + 5) * 2.1;
    const phase = seeded(s + 6) * Math.PI * 2;
    const x = (((baseX + frame * speedX) % (W + 40)) + W + 40) % (W + 40) - 20;
    const y = (((baseY + frame * speedY) % (H + 40)) + H + 40) % (H + 40) - 20;
    const twinkle = 0.5 + 0.5 * Math.sin(frame * (isNet ? 0.07 : 0.045) + phase);
    const alpha = (isNet ? 0.16 : 0.13) + twinkle * (isNet ? 0.24 : 0.16);
    const color = isNet ? (i % 3 === 0 ? "#EFE4BE" : "#BBD4E0") : "#D8C5A5";
    return { x, y, r, alpha, color };
  });

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {items.map((it, idx) => (
        <circle key={idx} cx={it.x} cy={it.y} r={it.r} fill={it.color} opacity={it.alpha} />
      ))}
    </svg>
  );
};

const ShotFx: React.FC<{
  fx: string;
  image: string;
  frame: number;
  durationInFrames: number;
  baseTransform: string;
}> = ({ fx, image, frame, durationInFrames, baseTransform }) => {
  const p = interpolate(frame, [0, durationInFrames], [0, 1], { extrapolateRight: "clamp" });

  if (fx === "billboard_flicker") {
    const f1 = Math.abs(p - 0.28) < 0.025 ? 1 : 0;
    const f2 = Math.abs(p - 0.34) < 0.018 ? 0.9 : 0;
    const f3 = Math.abs(p - 0.68) < 0.028 ? 1 : 0;
    const flash = Math.max(f1, f2, f3);
    const blackout = p > 0.72 ? interpolate(p, [0.72, 0.85], [0, 0.42], { extrapolateRight: "clamp" }) : 0;
    const sandDrift = interpolate(p, [0, 1], [-10, 10]);
    return (
      <>
        {flash > 0 && (
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 40% 28% at 58% 35%, rgba(236,248,255,0.72) 0%, rgba(196,226,244,0.28) 48%, transparent 80%)",
              mixBlendMode: "screen",
              opacity: flash,
              pointerEvents: "none",
            }}
          />
        )}
        {blackout > 0 && (
          <AbsoluteFill
            style={{
              background: "radial-gradient(ellipse 44% 32% at 58% 36%, rgba(12,16,20,0.62) 0%, transparent 78%)",
              opacity: blackout,
              pointerEvents: "none",
            }}
          />
        )}
        <AbsoluteFill
          style={{
            background: "linear-gradient(180deg, transparent 54%, rgba(188,160,120,0.16) 82%, rgba(168,138,98,0.28) 100%)",
            transform: `translateX(${sandDrift}%)`,
            pointerEvents: "none",
          }}
        />
      </>
    );
  }

  if (fx === "mirror_lag") {
    const lagWave = interpolate(p, [0.32, 0.48, 0.68, 0.86], [0, 1, 0.95, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const shiftX = lagWave * 12 + Math.sin(frame * 0.42) * lagWave * 2.5;
    const shiftY = lagWave * -4;
    const mask = "linear-gradient(90deg, transparent 56%, rgba(0,0,0,0.45) 60%, black 66%)";
    return (
      <>
        <AbsoluteFill style={{ WebkitMaskImage: mask, maskImage: mask, opacity: lagWave * 0.72, pointerEvents: "none" }}>
          <Img
            src={shotUrl(image)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `${baseTransform} translate(${shiftX}px, ${shiftY}px)`,
              filter: "brightness(1.08) contrast(1.06)",
            }}
          />
        </AbsoluteFill>
        <AbsoluteFill
          style={{
            background: "linear-gradient(112deg, transparent 40%, rgba(226,242,252,0.22) 50%, transparent 60%)",
            transform: `translateX(${interpolate(p, [0, 1], [-38, 42])}%)`,
            WebkitMaskImage: mask,
            maskImage: mask,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      </>
    );
  }

  if (fx === "memory_tree") {
    const pulse = 0.5 + 0.5 * Math.sin(frame * 0.095);
    return (
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle 30% at 49% 54%, rgba(246,230,178,0.42) 0%, rgba(214,198,156,0.16) 46%, transparent 78%)",
          mixBlendMode: "screen",
          opacity: 0.45 + pulse * 0.45,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (fx === "pupil_glow") {
    const pulse = 0.4 + 0.6 * Math.sin(frame * 0.12);
    return (
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle 4.8% at 42% 42.6%, rgba(255,244,200,0.65) 0%, rgba(214,198,156,0.18) 50%, transparent 80%), radial-gradient(circle 4.8% at 59.7% 42.6%, rgba(255,244,200,0.65) 0%, rgba(214,198,156,0.18) 50%, transparent 80%)",
          mixBlendMode: "screen",
          opacity: 0.42 + pulse * 0.48,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (fx === "overhead_beam") {
    const beam = interpolate(p, [0.0, 0.35, 0.85], [0.85, 0.45, 0.25], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return (
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 18% 76% at 50% 42%, rgba(242,248,255,0.58) 0%, rgba(218,234,246,0.22) 52%, transparent 82%)",
          mixBlendMode: "screen",
          opacity: beam,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (fx === "drone_shake") {
    const sweep = 0.5 + 0.5 * Math.sin(frame * 0.16);
    return (
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 15% 50% at 52% 52%, rgba(226,240,248,0.34) 0%, rgba(190,214,228,0.12) 52%, transparent 80%)",
          transform: `rotate(16deg) translateX(${Math.sin(frame * 0.05) * 1.8}%)`,
          mixBlendMode: "screen",
          opacity: 0.4 + sweep * 0.48,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (fx === "starmap") {
    const proj = 0.72 + 0.28 * Math.sin(frame * 0.13);
    const stars = Array.from({ length: 26 }, (_, i) => ({
      sx: 860 + seeded(i * 19 + 3) * 410,
      sy: 55 + seeded(i * 19 + 7) * 345,
      r: 1.2 + seeded(i * 19 + 11) * 1.9,
      tw: 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(frame * 0.1 + i * 1.7), 2),
    }));
    return (
      <>
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle 6.5% at 36% 63.5%, rgba(255,236,188,0.48) 0%, rgba(235,205,148,0.16) 55%, transparent 85%)",
            mixBlendMode: "screen",
            opacity: proj,
            pointerEvents: "none",
          }}
        />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {stars.map((st, idx) => (
            <circle key={idx} cx={st.sx} cy={st.sy} r={st.r} fill="#FFF7DF" opacity={st.tw * 0.85} />
          ))}
        </svg>
      </>
    );
  }

  if (fx === "steam_only" || fx === "mirror_steam") {
    const steamY = interpolate(p, [0, 1], [8, -8]);
    const sigPulse = 0.45 + 0.55 * Math.sin(frame * 0.18);
    const glitch = Math.abs(Math.sin(frame * 0.43)) > 0.92 ? 0.65 : 0;
    return (
      <>
        {fx === "mirror_steam" && (
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 22% 10% at 76% 47%, rgba(238,248,255,0.58) 0%, rgba(196,222,238,0.2) 55%, transparent 82%)",
              mixBlendMode: "screen",
              opacity: 0.38 + sigPulse * 0.42 + glitch,
              pointerEvents: "none",
            }}
          />
        )}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse 46% 32% at 24% 76%, rgba(220,232,240,0.22) 0%, transparent 72%), radial-gradient(ellipse 40% 28% at 82% 78%, rgba(220,232,240,0.24) 0%, transparent 72%)",
            transform: `translateY(${steamY}%)`,
            pointerEvents: "none",
          }}
        />
      </>
    );
  }

  if (fx === "green_flash") {
    const gp = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(frame * 0.18), 1.5);
    return (
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle 16% at 69.2% 41.5%, rgba(92,255,156,0.42) 0%, rgba(46,214,116,0.14) 48%, transparent 78%)",
          mixBlendMode: "screen",
          opacity: gp,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (fx === "red_alarm") {
    const pulse = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(frame * 0.34), 2);
    return (
      <>
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle 9% at 62.9% 52.7%, rgba(255,72,56,0.88) 0%, rgba(224,38,32,0.32) 44%, transparent 78%), radial-gradient(ellipse 11% 16% at 62.9% 84%, rgba(235,48,38,0.44) 0%, transparent 76%)",
            mixBlendMode: "screen",
            opacity: 0.45 + pulse * 0.55,
            pointerEvents: "none",
          }}
        />
        <AbsoluteFill
          style={{
            boxShadow: `inset 0 0 150px rgba(145, 22, 18, ${(0.18 + pulse * 0.24).toFixed(3)})`,
            pointerEvents: "none",
          }}
        />
      </>
    );
  }

  if (fx === "scanlines") {
    return (
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, rgba(232,237,240,0.9) 0px, rgba(232,237,240,0.9) 1px, transparent 1px, transparent 4px)",
          opacity: 0.05,
          pointerEvents: "none",
        }}
      />
    );
  }

  return null;
};

const TransitionOverlay: React.FC<{
  transitionIn: string;
  transitionOut: string;
  frame: number;
  durationInFrames: number;
  image: string;
}> = ({ transitionIn, transitionOut, frame, durationInFrames, image }) => {
  const layers: React.ReactNode[] = [];

  if (transitionIn === "glitch_cut" && frame < 11) {
    const t = 1 - frame / 11;
    const shift = (frame % 2 === 0 ? 1 : -1) * Math.round(18 * t);
    layers.push(
      <AbsoluteFill key="glitch-slice" style={{ pointerEvents: "none", overflow: "hidden", zIndex: 18 }}>
        <AbsoluteFill
          style={{
            clipPath: "inset(18% 0 58% 0)",
            transform: `translateX(${shift}px)`,
            opacity: 0.85 * t,
            mixBlendMode: "screen",
          }}
        >
          <Img src={shotUrl(image)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "hue-rotate(160deg) contrast(1.4)" }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ clipPath: "inset(62% 0 20% 0)", transform: `translateX(${-shift * 1.2}px)`, opacity: 0.8 * t }}>
          <Img src={shotUrl(image)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.3)" }} />
        </AbsoluteFill>
        <AbsoluteFill
          style={{
            backgroundImage:
              "repeating-linear-gradient(180deg, rgba(220,242,255,0.65) 0px, rgba(220,242,255,0.65) 2px, transparent 2px, transparent 6px)",
            opacity: 0.35 * t,
          }}
        />
      </AbsoluteFill>,
    );
  }

  if (transitionIn === "white_flash" && frame < 14) {
    const op = interpolate(frame, [0, 3, 13], [0.95, 0.88, 0], { extrapolateRight: "clamp" });
    layers.push(<AbsoluteFill key="wflash" style={{ backgroundColor: "#F5F9FC", opacity: op, pointerEvents: "none", zIndex: 18 }} />);
  }

  if (transitionIn === "dip_black" && frame < 12) {
    const op = interpolate(frame, [0, 12], [1, 0], { extrapolateRight: "clamp" });
    layers.push(<AbsoluteFill key="dipin" style={{ backgroundColor: "#06080B", opacity: op, pointerEvents: "none", zIndex: 18 }} />);
  }

  if (transitionIn === "fade_in" && frame < 18) {
    const op = interpolate(frame, [0, 18], [1, 0], { extrapolateRight: "clamp" });
    layers.push(<AbsoluteFill key="fadein" style={{ backgroundColor: "#06080B", opacity: op, pointerEvents: "none", zIndex: 18 }} />);
  }

  if (transitionOut === "smash_black" && frame >= durationInFrames - 10) {
    layers.push(<AbsoluteFill key="smash" style={{ backgroundColor: "#000000", pointerEvents: "none", zIndex: 25 }} />);
  }

  return <>{layers}</>;
};

export const ComicScene: React.FC<{
  scene: Scene;
  prevImage?: string;
  prevWorld?: "reality" | "network";
  index: number;
}> = ({ scene, prevImage, prevWorld, index }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const pSmooth = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const pLin = interpolate(frame, [0, durationInFrames], [0, 1], { extrapolateRight: "clamp" });

  const baseScale = scene.image === "ch04_s02.jpg" ? 1.085 : 1.035;
  const amp = scene.still ? 0.028 : 0.068;

  let scale = baseScale;
  let x = 0;
  let y = 0;

  if (scene.cutIn) {
    // 2688p 超清“一图两镜”二次景别切镜：前半段优雅建立空间，转折点干净切入局部特写！
    const cutAt = Math.round((scene.cutIn.atRatio ?? 0.50) * durationInFrames);
    const targetScale = scene.cutIn.scale ?? 1.26;
    const endScale = scene.cutIn.endScale ?? targetScale + 0.055;
    const tx = scene.cutIn.x ?? 0;
    const ty = scene.cutIn.y ?? 0;
    const isPush = scene.cutIn.style === "push";

    if (frame < cutAt) {
      const p1 = interpolate(frame, [0, Math.max(1, cutAt)], [0, 1], {
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });
      scale = baseScale + 0.045 * p1;
      x = interpolate(p1, [0, 1], [-0.8, 0.4]);
      y = interpolate(p1, [0, 1], [0.25, -0.15]);
    } else if (isPush) {
      const p2 = interpolate(frame, [cutAt, Math.min(durationInFrames, cutAt + 18)], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      const pTail = interpolate(frame, [cutAt + 18, durationInFrames], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      scale = interpolate(p2, [0, 1], [baseScale + 0.045, targetScale]) + (endScale - targetScale) * pTail;
      x = interpolate(p2, [0, 1], [0.4, tx]);
      y = interpolate(p2, [0, 1], [-0.15, ty]);
    } else {
      const p2 = interpolate(frame, [cutAt, durationInFrames], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.sin),
      });
      scale = interpolate(p2, [0, 1], [targetScale, endScale]);
      x = tx + interpolate(p2, [0, 1], [0, tx >= 0 ? 0.6 : -0.6]);
      y = ty + interpolate(p2, [0, 1], [0, -0.4]);
    }
  } else if (scene.cam) {
    scale = interpolate(pSmooth, [0, 1], [scene.cam.fromScale ?? baseScale, scene.cam.toScale ?? baseScale + amp]);
    x = interpolate(pSmooth, [0, 1], [scene.cam.fromX ?? 0, scene.cam.toX ?? 0]);
    y = interpolate(pSmooth, [0, 1], [scene.cam.fromY ?? 0, scene.cam.toY ?? 0]);
  } else {
    const mode = index % 4;
    if (mode === 0) {
      scale = baseScale + amp * pSmooth;
      x = interpolate(pSmooth, [0, 1], [-0.9, 0.9]);
      y = interpolate(pSmooth, [0, 1], [0.35, -0.35]);
    } else if (mode === 1) {
      scale = baseScale + amp * (1 - pSmooth);
      x = interpolate(pSmooth, [0, 1], [0.95, -0.95]);
      y = interpolate(pSmooth, [0, 1], [-0.3, 0.3]);
    } else if (mode === 2) {
      scale = baseScale + amp * 0.85 * pSmooth;
      x = interpolate(pSmooth, [0, 1], [-0.45, 0.45]);
      y = interpolate(pSmooth, [0, 1], [0.85, -0.75]);
    } else {
      scale = baseScale + amp * 0.85 * (1 - pSmooth);
      x = interpolate(pSmooth, [0, 1], [0.55, -0.55]);
      y = interpolate(pSmooth, [0, 1], [-0.65, 0.65]);
    }
  }

  let jx = scene.world === "reality" && !scene.still ? Math.sin(frame * 0.045 + index) * 1.1 : 0;
  let jy = scene.world === "reality" && !scene.still ? Math.cos(frame * 0.038 + index) * 0.8 : 0;

  if (scene.fx === "billboard_flicker") {
    if (Math.abs(pLin - 0.28) < 0.025 || Math.abs(pLin - 0.68) < 0.028) {
      jx += (frame % 2 === 0 ? 1 : -1) * 5.0;
    }
  } else if (scene.fx === "drone_shake") {
    jx += Math.sin(frame * 0.39) * 3.0 + Math.cos(frame * 0.67) * 1.4;
    jy += Math.cos(frame * 0.47) * 2.0;
  } else if (scene.fx === "red_alarm") {
    scale += 0.008 * Math.pow(0.5 + 0.5 * Math.sin(frame * 0.34), 2);
  }

  const baseTransform = `scale(${scale.toFixed(4)}) translate(${x.toFixed(3)}%, ${y.toFixed(3)}%) translate(${jx.toFixed(1)}px, ${jy.toFixed(1)}px)`;
  const isCrossfade = scene.transitionIn === "crossfade" && prevImage && frame < 12;
  const incomingOp = isCrossfade ? interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const lockFx = ["red_alarm", "green_flash", "memory_tree", "pupil_glow", "starmap"].includes(scene.fx);
  const worldFilter = scene.world === "network" ? "contrast(1.03) saturate(0.96)" : "contrast(1.02)";

  // 随情绪触发的光影聚焦（focusCue）
  let focusDim = 0;
  if (scene.focusCue) {
    const fAt = Math.round((scene.focusCue.atRatio ?? 0.5) * durationInFrames);
    focusDim = interpolate(frame, [fAt, fAt + 20], [0, scene.focusCue.dimOuter ?? 0.34], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, overflow: "hidden" }}>
      {isCrossfade && prevImage && (
        <AbsoluteFill>
          <Img src={shotUrl(prevImage)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.06)" }} />
        </AbsoluteFill>
      )}

      <AbsoluteFill style={{ opacity: incomingOp }}>
        <AbsoluteFill style={lockFx ? { transform: baseTransform } : undefined}>
          <Img
            src={shotUrl(scene.image)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: lockFx ? undefined : baseTransform,
              filter: worldFilter,
            }}
          />
          {lockFx && (
            <ShotFx fx={scene.fx} image={scene.image} frame={frame} durationInFrames={durationInFrames} baseTransform={baseTransform} />
          )}
        </AbsoluteFill>

        {scene.world === "network" && (
          <AbsoluteFill
            style={{
              opacity: 0.08,
              mixBlendMode: "screen",
              transform: "translateX(1.5px)",
              pointerEvents: "none",
            }}
          >
            <Img
              src={shotUrl(scene.image)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: baseTransform,
                filter: "hue-rotate(175deg) saturate(1.8)",
              }}
            />
          </AbsoluteFill>
        )}

        {!lockFx && (
          <ShotFx fx={scene.fx} image={scene.image} frame={frame} durationInFrames={durationInFrames} baseTransform={baseTransform} />
        )}

        <AmbientParticles world={scene.world} frame={frame} seedOffset={index + 17} count={scene.fx === "memory_tree" ? 28 : 16} />

        {scene.world === "reality" && <FilmGrainLayer frame={frame} />}

        <AbsoluteFill
          style={{
            boxShadow:
              scene.world === "network"
                ? "inset 0 0 90px rgba(10,20,30,0.28)"
                : "inset 0 0 130px rgba(10,8,6,0.52)",
            pointerEvents: "none",
          }}
        />

        {focusDim > 0.01 && (
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 58% 58% at 50% 45%, transparent 35%, rgba(4,6,10,${focusDim.toFixed(3)}) 100%)`,
              pointerEvents: "none",
            }}
          />
        )}
      </AbsoluteFill>

      {scene.panelInset && (
        <PanelInsetOverlay
          spec={scene.panelInset}
          image={scene.image}
          world={scene.world}
          frame={frame}
          durationInFrames={durationInFrames}
        />
      )}

      <WorldLetterbox world={scene.world} prevWorld={prevWorld} frame={frame} />

      <TransitionOverlay
        transitionIn={scene.transitionIn}
        transitionOut={scene.transitionOut}
        frame={frame}
        durationInFrames={durationInFrames}
        image={scene.image}
      />

      {scene.chapterCard && <ChapterOverlay card={scene.chapterCard} />}

      <LocationStamp
        tag={scene.locationTag}
        world={scene.world}
        delayFrames={scene.chapterCard ? scene.chapterCard.frames || 48 : 0}
      />
      <SubtitleBand clauses={scene.clauses} world={scene.world} heroQuote={scene.heroQuote} />
    </AbsoluteFill>
  );
};
