import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, H, W } from "./tokens";
import type { Scene } from "./types";
import { LocationStamp, SubtitleBand } from "./Overlays";

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const shotUrl = (filename: string) => staticFile(`current/shots/${filename}`);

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
      <AbsoluteFill key="glitch-slice" style={{ pointerEvents: "none", overflow: "hidden" }}>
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
    layers.push(<AbsoluteFill key="wflash" style={{ backgroundColor: "#F5F9FC", opacity: op, pointerEvents: "none" }} />);
  }

  if (transitionIn === "dip_black" && frame < 12) {
    const op = interpolate(frame, [0, 12], [1, 0], { extrapolateRight: "clamp" });
    layers.push(<AbsoluteFill key="dipin" style={{ backgroundColor: "#06080B", opacity: op, pointerEvents: "none" }} />);
  }

  if (transitionIn === "fade_in" && frame < 18) {
    const op = interpolate(frame, [0, 18], [1, 0], { extrapolateRight: "clamp" });
    layers.push(<AbsoluteFill key="fadein" style={{ backgroundColor: "#06080B", opacity: op, pointerEvents: "none" }} />);
  }

  if (transitionOut === "smash_black" && frame >= durationInFrames - 10) {
    layers.push(<AbsoluteFill key="smash" style={{ backgroundColor: "#000000", pointerEvents: "none" }} />);
  }

  return <>{layers}</>;
};

export const ComicScene: React.FC<{
  scene: Scene;
  prevImage?: string;
  index: number;
}> = ({ scene, prevImage, index }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = interpolate(frame, [0, durationInFrames], [0, 1], { extrapolateRight: "clamp" });

  const durSec = durationInFrames / 30;
  let beatIdx = 0;
  if (durSec > 8.5 && scene.clauses.length >= 2) {
    if (durSec > 16.5) {
      if (frame >= Math.round(durationInFrames * 0.76)) beatIdx = 3;
      else if (frame >= Math.round(durationInFrames * 0.52)) beatIdx = 2;
      else if (frame >= Math.round(durationInFrames * 0.28)) beatIdx = 1;
    } else if (durSec > 13.0) {
      if (frame >= Math.round(durationInFrames * 0.68)) beatIdx = 2;
      else if (frame >= Math.round(durationInFrames * 0.36)) beatIdx = 1;
    } else {
      if (frame >= Math.round(durationInFrames * 0.48)) beatIdx = 1;
    }
  }

  const baseScale = scene.image === "ch04_s02.jpg" ? 1.085 : 1.04;
  const amp = scene.still ? 0.025 : 0.055;
  const mode = (index + beatIdx) % 4;

  let scale = baseScale;
  let x = 0;
  let y = 0;
  if (beatIdx === 0) {
    if (mode === 0) {
      scale = baseScale + amp * p;
      x = interpolate(p, [0, 1], [-0.7, 0.7]);
      y = interpolate(p, [0, 1], [0.25, -0.25]);
    } else if (mode === 1) {
      scale = baseScale + amp * (1 - p);
      x = interpolate(p, [0, 1], [0.75, -0.75]);
      y = interpolate(p, [0, 1], [-0.25, 0.25]);
    } else if (mode === 2) {
      scale = baseScale + amp * 0.85 * p;
      x = interpolate(p, [0, 1], [-0.35, 0.35]);
      y = interpolate(p, [0, 1], [0.65, -0.55]);
    } else {
      scale = baseScale + amp * 0.85 * (1 - p);
      x = interpolate(p, [0, 1], [0.35, -0.35]);
      y = interpolate(p, [0, 1], [-0.55, 0.65]);
    }
  } else if (beatIdx === 1) {
    const p2 = interpolate(frame, [durationInFrames * 0.28, durationInFrames], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    scale = baseScale + 0.075 + 0.035 * p2;
    x = index % 2 === 0 ? interpolate(p2, [0, 1], [1.4, 2.2]) : interpolate(p2, [0, 1], [-1.4, -2.2]);
    y = interpolate(p2, [0, 1], [0.8, 1.4]);
  } else if (beatIdx === 2) {
    const p3 = interpolate(frame, [durationInFrames * 0.52, durationInFrames], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    scale = baseScale + 0.11 + 0.03 * p3;
    x = index % 2 === 0 ? interpolate(p3, [0, 1], [-1.8, -2.5]) : interpolate(p3, [0, 1], [1.8, 2.5]);
    y = interpolate(p3, [0, 1], [1.0, 0.3]);
  } else {
    const p4 = interpolate(frame, [durationInFrames * 0.76, durationInFrames], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    scale = baseScale + 0.08 - 0.035 * p4;
    x = interpolate(p4, [0, 1], [index % 2 === 0 ? -1.0 : 1.0, 0]);
    y = interpolate(p4, [0, 1], [0.4, 0]);
  }

  let jx = 0;
  let jy = 0;
  if (scene.fx === "billboard_flicker") {
    if (Math.abs(p - 0.28) < 0.025 || Math.abs(p - 0.68) < 0.028) {
      jx = (frame % 2 === 0 ? 1 : -1) * 5.0;
    }
  } else if (scene.fx === "drone_shake") {
    jx = Math.sin(frame * 0.39) * 3.0 + Math.cos(frame * 0.67) * 1.4;
    jy = Math.cos(frame * 0.47) * 2.0;
  } else if (scene.fx === "red_alarm") {
    scale += 0.008 * Math.pow(0.5 + 0.5 * Math.sin(frame * 0.34), 2);
  }

  const baseTransform = `scale(${scale.toFixed(4)}) translate(${x.toFixed(3)}%, ${y.toFixed(3)}%) translate(${jx.toFixed(1)}px, ${jy.toFixed(1)}px)`;
  const isCrossfade = scene.transitionIn === "crossfade" && prevImage && frame < 12;
  const incomingOp = isCrossfade ? interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const lockFx = ["red_alarm", "green_flash", "memory_tree", "pupil_glow", "starmap"].includes(scene.fx);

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
            }}
          />
          {lockFx && (
            <ShotFx fx={scene.fx} image={scene.image} frame={frame} durationInFrames={durationInFrames} baseTransform={baseTransform} />
          )}
        </AbsoluteFill>

        {!lockFx && (
          <ShotFx fx={scene.fx} image={scene.image} frame={frame} durationInFrames={durationInFrames} baseTransform={baseTransform} />
        )}

        <AmbientParticles world={scene.world} frame={frame} seedOffset={index + 17} count={scene.fx === "memory_tree" ? 28 : 16} />

        <AbsoluteFill
          style={{
            boxShadow: scene.world === "network" ? "inset 0 0 90px rgba(12,18,24,0.32)" : "inset 0 0 115px rgba(8,12,16,0.48)",
            pointerEvents: "none",
          }}
        />
      </AbsoluteFill>

      <TransitionOverlay
        transitionIn={scene.transitionIn}
        transitionOut={scene.transitionOut}
        frame={frame}
        durationInFrames={durationInFrames}
        image={scene.image}
      />

      <LocationStamp tag={scene.locationTag} />
      <SubtitleBand clauses={scene.clauses} />
    </AbsoluteFill>
  );
};
