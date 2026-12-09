export interface BrushPoint {
  x: number;
  y: number;
  pressure: number; // 0..1
  timestamp: number;
  width: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface StrokeValidationResult {
  valid: boolean;
  score: number; // 0..100
  reasonPt: string;
}

export interface CharacterStrokeData {
  strokes: string[]; // SVG paths in MakeMeAHanzi 1024x1024 space
  medians: number[][][]; // array of stroke medians [[x, y], ...]
}

/**
 * Converts a MakeMeAHanzi / hanzi-writer coordinate [mx, my] (x: 0..1024, y: -124..900)
 * into HTML5 Canvas pixel coordinates inside a square canvas of `canvasSize` with `padding`.
 */
export function mapHanziCoordToCanvas(
  mx: number,
  my: number,
  canvasSize: number,
  padding = 22
): Point2D {
  const inner = canvasSize - padding * 2;
  return {
    x: padding + (mx / 1024) * inner,
    y: padding + ((900 - my) / 1024) * inner,
  };
}

/**
 * Computes dynamic calligraphy brush width from PointerEvent pressure & velocity.
 * Uses hardware pressure directly for styluses/tablets and smoothly blends velocity
 * tapering when a standard mouse reports constant 0.5 pressure.
 */
export function computeBrushWidth(params: {
  pressure: number;
  pointerType: string;
  velocityPxPerMs: number;
  prevWidth?: number;
  minWidth?: number;
  maxWidth?: number;
}): number {
  const minW = params.minWidth ?? 3.2;
  const maxW = params.maxWidth ?? 18.5;

  const hasHardwarePressure =
    params.pointerType === "pen" ||
    (params.pressure > 0 && Math.abs(params.pressure - 0.5) > 0.02);

  let effectivePressure: number;
  if (hasHardwarePressure) {
    effectivePressure = Math.max(0.05, Math.min(1, params.pressure));
  } else {
    // Velocity-based calligraphy feel for mouse/trackpad
    const speedNorm = Math.max(0, Math.min(1, params.velocityPxPerMs / 1.6));
    effectivePressure = Math.max(0.18, Math.min(0.85, 0.72 - speedNorm * 0.45));
  }

  // Calligraphic non-linear curve (fine hairlines, rich thick ink press)
  const curved = Math.pow(effectivePressure, 1.25);
  const targetWidth = minW + curved * (maxW - minW);

  if (typeof params.prevWidth === "number") {
    return params.prevWidth * 0.55 + targetWidth * 0.45;
  }
  return targetWidth;
}

export function euclideanDist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pathLength(points: Point2D[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += euclideanDist(points[i - 1], points[i]);
  }
  return len;
}

/**
 * Resamples a polyline into `count` equidistant points for shape comparison.
 */
export function resamplePath(points: Point2D[], count = 16): Point2D[] {
  if (points.length === 0) return [];
  if (points.length === 1 || count <= 1) return Array(count).fill(points[0]);

  const totalLen = pathLength(points);
  if (totalLen < 0.001) {
    return Array(count).fill(points[0]);
  }

  const step = totalLen / (count - 1);
  const resampled: Point2D[] = [{ ...points[0] }];
  let accum = 0;
  let prev = { ...points[0] };

  for (let i = 1; i < points.length; i++) {
    const curr = points[i];
    let segLen = euclideanDist(prev, curr);
    while (accum + segLen >= step && resampled.length < count) {
      const remain = step - accum;
      const t = segLen > 0 ? remain / segLen : 0;
      const nx = prev.x + (curr.x - prev.x) * t;
      const ny = prev.y + (curr.y - prev.y) * t;
      const newPt = { x: nx, y: ny };
      resampled.push(newPt);
      prev = newPt;
      segLen = euclideanDist(prev, curr);
      accum = 0;
    }
    accum += segLen;
    prev = curr;
  }

  while (resampled.length < count) {
    resampled.push({ ...points[points.length - 1] });
  }
  return resampled;
}

/**
 * Validates a user-drawn stroke against the target character's expected median stroke.
 * Checks start position, stroke direction (cosine similarity), and overall trajectory distance.
 */
export function validateUserStroke(
  userPoints: Point2D[],
  targetMedianCanvas: Point2D[],
  canvasSize: number
): StrokeValidationResult {
  if (userPoints.length < 2 || targetMedianCanvas.length < 2) {
    return {
      valid: false,
      score: 0,
      reasonPt: "Traço muito curto. Desenhe o traço completo.",
    };
  }

  const userLen = pathLength(userPoints);
  const targetLen = pathLength(targetMedianCanvas);
  const minStrokeLen = Math.max(10, targetLen * 0.25);

  if (userLen < minStrokeLen) {
    return {
      valid: false,
      score: 18,
      reasonPt: "Traço curto demais para este componente.",
    };
  }

  const uRes = resamplePath(userPoints, 16);
  const tRes = resamplePath(targetMedianCanvas, 16);

  // 1. Start and end proximity
  const startDist = euclideanDist(uRes[0], tRes[0]);
  const endDist = euclideanDist(uRes[uRes.length - 1], tRes[tRes.length - 1]);

  // 2. Average point-to-point distance
  let totalDist = 0;
  for (let i = 0; i < uRes.length; i++) {
    totalDist += euclideanDist(uRes[i], tRes[i]);
  }
  const avgDist = totalDist / uRes.length;

  // 3. Overall vector direction similarity
  const uVecX = uRes[uRes.length - 1].x - uRes[0].x;
  const uVecY = uRes[uRes.length - 1].y - uRes[0].y;
  const tVecX = tRes[tRes.length - 1].x - tRes[0].x;
  const tVecY = tRes[tRes.length - 1].y - tRes[0].y;

  const uMag = Math.hypot(uVecX, uVecY);
  const tMag = Math.hypot(tVecX, tVecY);
  const cosSim = uMag > 4 && tMag > 4 ? (uVecX * tVecX + uVecY * tVecY) / (uMag * tMag) : 1;

  // Thresholds scaled to canvasSize (280px default)
  const maxStartDist = canvasSize * 0.3;
  const maxAvgDist = canvasSize * 0.24;
  const maxEndDist = canvasSize * 0.34;

  // Check reversed direction first
  if (cosSim < 0.25 && targetLen > canvasSize * 0.12) {
    return {
      valid: false,
      score: Math.max(10, Math.round((cosSim + 1) * 20)),
      reasonPt: "Direção invertida: siga a seta azul (da esquerda para a direita / cima para baixo).",
    };
  }

  if (startDist > maxStartDist) {
    return {
      valid: false,
      score: Math.max(15, Math.round((1 - startDist / canvasSize) * 70)),
      reasonPt: "Ordem ou ponto inicial incorreto: comece no ponto azul destacado.",
    };
  }

  if (avgDist > maxAvgDist || endDist > maxEndDist) {
    return {
      valid: false,
      score: Math.max(25, Math.round((1 - avgDist / canvasSize) * 85)),
      reasonPt: "Trajeto fora da linha esperada. Tente acompanhar o guia do traço.",
    };
  }

  const distScore = Math.max(0, 1 - avgDist / maxAvgDist);
  const dirScore = Math.max(0, (cosSim + 1) / 2);
  const score = Math.min(100, Math.max(68, Math.round(62 + distScore * 26 + dirScore * 12)));

  return {
    valid: true,
    score,
    reasonPt: score >= 88 ? "Traço preciso!" : "Traço correto!",
  };
}

/**
 * Offline fallback stroke medians for core starter characters if CDN data is unavailable.
 */
export const OFFLINE_STROKE_FALLBACKS: Record<string, CharacterStrokeData> = {
  一: {
    strokes: ["M 160 440 L 860 440 L 860 500 L 160 500 Z"],
    medians: [[[180, 470], [512, 475], [840, 470]]],
  },
  二: {
    strokes: [
      "M 260 610 L 760 610 L 760 665 L 260 665 Z",
      "M 150 260 L 870 260 L 870 320 L 150 320 Z",
    ],
    medians: [
      [[270, 640], [750, 640]],
      [[170, 290], [860, 290]],
    ],
  },
  三: {
    strokes: [
      "M 260 690 L 760 690 L 760 740 L 260 740 Z",
      "M 290 450 L 730 450 L 730 500 L 290 500 Z",
      "M 150 200 L 870 200 L 870 255 L 150 255 Z",
    ],
    medians: [
      [[270, 715], [750, 715]],
      [[300, 475], [720, 475]],
      [[165, 228], [860, 228]],
    ],
  },
  人: {
    strokes: [
      "M 510 780 Q 430 420 180 120 L 240 90 Q 490 380 565 760 Z",
      "M 470 500 Q 620 260 850 110 L 810 70 Q 580 230 445 470 Z",
    ],
    medians: [
      [[530, 760], [420, 450], [210, 110]],
      [[460, 480], [630, 270], [830, 95]],
    ],
  },
  大: {
    strokes: [
      "M 180 550 L 840 550 L 840 605 L 180 605 Z",
      "M 500 810 Q 460 390 175 110 L 230 80 Q 515 360 555 795 Z",
      "M 510 530 Q 650 270 860 115 L 820 75 Q 610 245 480 505 Z",
    ],
    medians: [
      [[195, 578], [825, 578]],
      [[525, 795], [460, 440], [205, 95]],
      [[500, 515], [660, 275], [840, 95]],
    ],
  },
};

/**
 * Web Audio API synthesized real-time sound feedback for stroke validation.
 * Runs 100% offline with zero external audio assets.
 */
export function playStrokeFeedbackSound(type: "success" | "error" | "complete"): void {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "success") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09); // A5
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === "error") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      // Character completed: warm pentatonic arpeggio (C5 - E5 - G5 - C6)
      const freqs = [523.25, 659.25, 783.99, 1046.5];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const t = now + idx * 0.065;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.07, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

    window.setTimeout(() => {
      void ctx.close();
    }, 600);
  } catch {
    // Ignore autoplay-blocked audio context errors
  }
}
