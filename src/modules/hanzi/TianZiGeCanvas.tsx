import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FastForward,
  PenTool,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import {
  BrushPoint,
  CharacterStrokeData,
  computeBrushWidth,
  mapHanziCoordToCanvas,
  OFFLINE_STROKE_FALLBACKS,
  playStrokeFeedbackSound,
  Point2D,
  validateUserStroke,
} from "../../services/strokeValidator";
import { useLearning } from "../../context/LearningContext";
import { HelpTooltip } from "../../components/ui/HelpTooltip";

const CANVAS_SIZE = 440;
const CANVAS_PADDING = 34;
const AUTO_ADVANCE_DELAY_MS = 1500;

interface CompletedStroke {
  points: BrushPoint[];
  strokeIndex: number;
  score: number;
}

interface FlashStroke {
  points: BrushPoint[];
  color: string;
}

interface SuccessOverlayState {
  char: string;
  score: number;
  nextLabel: string;
}

interface TianZiGeCanvasProps {
  word: string;
  autoAdvance?: boolean;
  onCharacterComplete?: (char: string, avgScore: number) => void;
  onAutoAdvanceNext?: () => void;
}

function drawVariableWidthBrush(
  ctx: CanvasRenderingContext2D,
  points: BrushPoint[],
  color: string,
  alpha = 1
) {
  if (points.length === 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, points[0].width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const steps = Math.max(1, Math.ceil(dist / 1.5));

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = p0.x + (p1.x - p0.x) * t;
      const y = p0.y + (p1.y - p0.y) * t;
      const r = (p0.width + (p1.width - p0.width) * t) / 2;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMakeMeAHanziPath(
  ctx: CanvasRenderingContext2D,
  svgPath: string,
  fillStyle: string
) {
  const inner = CANVAS_SIZE - CANVAS_PADDING * 2;
  const scale = inner / 1024;
  ctx.save();
  ctx.translate(CANVAS_PADDING, CANVAS_PADDING);
  ctx.scale(scale, -scale);
  ctx.translate(0, -900);
  ctx.fillStyle = fillStyle;
  try {
    const path = new Path2D(svgPath);
    ctx.fill(path);
  } catch {
    // Ignore Path2D errors
  }
  ctx.restore();
}

export function TianZiGeCanvas({
  word,
  autoAdvance = true,
  onCharacterComplete,
  onAutoAdvanceNext,
}: TianZiGeCanvasProps) {
  const { logError } = useLearning();
  const chars = useMemo(
    () => Array.from(word).filter((c) => /[\u4e00-\u9fff]/.test(c)),
    [word]
  );
  const [charIndex, setCharIndex] = useState(0);
  const activeChar = chars[charIndex] || word[0] || "汉";

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentStrokeRef = useRef<BrushPoint[]>([]);
  const isDrawingRef = useRef(false);
  const animTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const onAutoAdvanceNextRef = useRef(onAutoAdvanceNext);

  useEffect(() => {
    onAutoAdvanceNextRef.current = onAutoAdvanceNext;
  }, [onAutoAdvanceNext]);

  const [charData, setCharData] = useState<CharacterStrokeData | null>(null);
  const [loadingCharData, setLoadingCharData] = useState(false);

  const [completedStrokes, setCompletedStrokes] = useState<CompletedStroke[]>([]);
  const [flashStroke, setFlashStroke] = useState<FlashStroke | null>(null);
  const [mistakesOnCurrent, setMistakesOnCurrent] = useState(0);
  const [successOverlay, setSuccessOverlay] = useState<SuccessOverlayState | null>(null);

  const [validationMode, setValidationMode] = useState(true);
  const [autoAdvanceEnabled, setAutoAdvanceEnabled] = useState(autoAdvance);
  const [showGuide, setShowGuide] = useState(true);
  const [memoryMode, setMemoryMode] = useState(false);
  const [memoryRevealed, setMemoryRevealed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [animatingIndex, setAnimatingIndex] = useState<number | null>(null);
  const [livePressurePct, setLivePressurePct] = useState(0);
  const [lastPointerType, setLastPointerType] = useState<string>("mouse");
  const [feedback, setFeedback] = useState<{
    tone: "idle" | "success" | "error" | "complete";
    message: string;
  }>({ tone: "idle", message: "Desenhe o 1º traço na ordem oficial." });

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearAutoAdvanceTimer();
    setSuccessOverlay(null);
    setCharIndex(0);
  }, [word, clearAutoAdvanceTimer]);

  useEffect(() => {
    let cancelled = false;
    clearAutoAdvanceTimer();
    setSuccessOverlay(null);
    setCompletedStrokes([]);
    setFlashStroke(null);
    setMistakesOnCurrent(0);
    setMemoryRevealed(false);
    setAnimatingIndex(null);
    setLoadingCharData(true);
    setFeedback({ tone: "idle", message: "Carregando ordem dos traços..." });

    void (async () => {
      try {
        const data = (await HanziWriter.loadCharacterData(
          activeChar
        )) as CharacterStrokeData | null;
        if (cancelled) return;
        if (data && Array.isArray(data.strokes) && Array.isArray(data.medians)) {
          setCharData(data);
          setFeedback({
            tone: "idle",
            message: `Traço 1 de ${data.strokes.length} · Comece no ponto azul.`,
          });
        } else {
          throw new Error("Empty stroke data");
        }
      } catch {
        if (cancelled) return;
        const fallback = OFFLINE_STROKE_FALLBACKS[activeChar] ?? null;
        setCharData(fallback);
        setFeedback({
          tone: "idle",
          message: fallback
            ? `Modo offline · Traço 1 de ${fallback.strokes.length}.`
            : "Modo livre ativo para este caractere.",
        });
      } finally {
        if (!cancelled) setLoadingCharData(false);
      }
    })();

    return () => {
      cancelled = true;
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      clearAutoAdvanceTimer();
    };
  }, [activeChar, clearAutoAdvanceTimer]);

  const totalExpectedStrokes = charData?.strokes.length ?? 0;
  const currentStrokeIdx = completedStrokes.length;
  const isCharacterDone =
    validationMode &&
    totalExpectedStrokes > 0 &&
    currentStrokeIdx >= totalExpectedStrokes;

  const expectedMedianCanvas: Point2D[] = useMemo(() => {
    if (!charData || currentStrokeIdx >= charData.medians.length) return [];
    return charData.medians[currentStrokeIdx].map(([mx, my]) =>
      mapHanziCoordToCanvas(mx, my, CANVAS_SIZE, CANVAS_PADDING)
    );
  }, [charData, currentStrokeIdx]);

  const redraw = useCallback(
    (activeStroke?: BrushPoint[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== CANVAS_SIZE * dpr) {
        canvas.width = CANVAS_SIZE * dpr;
        canvas.height = CANVAS_SIZE * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Clean paper surface
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Tian Zi Ge (田字格) dashed center cross & diagonals
      ctx.strokeStyle = "rgba(37, 99, 235, 0.22)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(0, CANVAS_SIZE / 2);
      ctx.lineTo(CANVAS_SIZE, CANVAS_SIZE / 2);
      ctx.moveTo(CANVAS_SIZE / 2, 0);
      ctx.lineTo(CANVAS_SIZE / 2, CANVAS_SIZE);
      ctx.stroke();

      ctx.strokeStyle = "rgba(26, 26, 26, 0.06)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(CANVAS_SIZE, CANVAS_SIZE);
      ctx.moveTo(CANVAS_SIZE, 0);
      ctx.lineTo(0, CANVAS_SIZE);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost outline
      const shouldShowGhost =
        (!memoryMode && showGuide) || (memoryMode && memoryRevealed);
      if (shouldShowGhost) {
        if (charData) {
          charData.strokes.forEach((svgPath, idx) => {
            if (animatingIndex === idx) {
              drawMakeMeAHanziPath(ctx, svgPath, "rgba(37, 99, 235, 0.85)");
            } else if (animatingIndex !== null && idx < animatingIndex) {
              drawMakeMeAHanziPath(ctx, svgPath, "rgba(26, 26, 26, 0.42)");
            } else {
              drawMakeMeAHanziPath(
                ctx,
                svgPath,
                memoryMode ? "rgba(37, 99, 235, 0.22)" : "rgba(26, 26, 26, 0.09)"
              );
            }
          });
        } else {
          ctx.save();
          ctx.fillStyle = memoryMode
            ? "rgba(37, 99, 235, 0.24)"
            : "rgba(26, 26, 26, 0.09)";
          ctx.font = `500 ${CANVAS_SIZE * 0.72}px "Noto Sans SC", "PingFang SC", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(activeChar, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 12);
          ctx.restore();
        }
      } else if (animatingIndex !== null && charData) {
        charData.strokes.forEach((svgPath, idx) => {
          if (idx === animatingIndex) {
            drawMakeMeAHanziPath(ctx, svgPath, "rgba(37, 99, 235, 0.85)");
          } else if (idx < animatingIndex) {
            drawMakeMeAHanziPath(ctx, svgPath, "rgba(26, 26, 26, 0.38)");
          }
        });
      }

      // Next-stroke start indicator & directional guide
      if (
        validationMode &&
        !isCharacterDone &&
        animatingIndex === null &&
        expectedMedianCanvas.length >= 2 &&
        (!memoryMode || mistakesOnCurrent > 0)
      ) {
        if (mistakesOnCurrent > 0 && charData?.strokes[currentStrokeIdx]) {
          drawMakeMeAHanziPath(
            ctx,
            charData.strokes[currentStrokeIdx],
            "rgba(37, 99, 235, 0.32)"
          );
        }

        if (showGuide || mistakesOnCurrent > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(37, 99, 235, 0.55)";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(expectedMedianCanvas[0].x, expectedMedianCanvas[0].y);
          for (let i = 1; i < expectedMedianCanvas.length; i++) {
            ctx.lineTo(expectedMedianCanvas[i].x, expectedMedianCanvas[i].y);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          const startPt = expectedMedianCanvas[0];
          ctx.beginPath();
          ctx.arc(startPt.x, startPt.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(37, 99, 235, 0.2)";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(startPt.x, startPt.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = "#2563EB";
          ctx.fill();
          ctx.restore();
        }
      }

      // Completed strokes (rich charcoal calligraphy ink)
      for (const stroke of completedStrokes) {
        drawVariableWidthBrush(ctx, stroke.points, "#1A1A1A", 0.96);
      }

      // Flash feedback
      if (flashStroke) {
        drawVariableWidthBrush(ctx, flashStroke.points, flashStroke.color, 0.88);
      }

      // Active stroke
      if (activeStroke && activeStroke.length > 0) {
        drawVariableWidthBrush(ctx, activeStroke, "#1A1A1A", 1);
      }

      ctx.restore();
    },
    [
      activeChar,
      animatingIndex,
      charData,
      completedStrokes,
      currentStrokeIdx,
      expectedMedianCanvas,
      flashStroke,
      isCharacterDone,
      memoryMode,
      memoryRevealed,
      mistakesOnCurrent,
      showGuide,
      validationMode,
    ]
  );

  useEffect(() => {
    redraw();
  }, [redraw]);

  const toBrushPoint = (
    clientX: number,
    clientY: number,
    pressure: number,
    pointerType: string,
    prevPoint?: BrushPoint
  ): BrushPoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) * CANVAS_SIZE) / rect.width;
    const y = ((clientY - rect.top) * CANVAS_SIZE) / rect.height;
    const now = performance.now();

    let velocity = 0.4;
    if (prevPoint) {
      const dt = Math.max(1, now - prevPoint.timestamp);
      velocity = Math.hypot(x - prevPoint.x, y - prevPoint.y) / dt;
    }

    const width = computeBrushWidth({
      pressure,
      pointerType,
      velocityPxPerMs: velocity,
      prevWidth: prevPoint?.width,
      minWidth: 4.5,
      maxWidth: 26,
    });

    return { x, y, pressure, timestamp: now, width };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isCharacterDone) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    setAnimatingIndex(null);
    setLastPointerType(e.pointerType || "mouse");

    const rawPressure = e.pressure > 0 ? e.pressure : 0.5;
    setLivePressurePct(Math.round(rawPressure * 100));

    const pt = toBrushPoint(
      e.clientX,
      e.clientY,
      rawPressure,
      e.pointerType || "mouse"
    );
    currentStrokeRef.current = [pt];
    redraw(currentStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;

    const nativeEvt = e.nativeEvent as PointerEvent;
    const events: PointerEvent[] =
      typeof nativeEvt.getCoalescedEvents === "function" &&
      nativeEvt.getCoalescedEvents().length > 0
        ? nativeEvt.getCoalescedEvents()
        : [nativeEvt];

    for (const evt of events) {
      const prev = currentStrokeRef.current[currentStrokeRef.current.length - 1];
      const p = evt.pressure > 0 ? evt.pressure : 0.5;
      const pt = toBrushPoint(
        evt.clientX,
        evt.clientY,
        p,
        evt.pointerType || "mouse",
        prev
      );
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 1.5) {
        currentStrokeRef.current.push(pt);
      }
      setLivePressurePct(Math.round(p * 100));
    }

    redraw(currentStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    setLivePressurePct(0);

    const drawn = [...currentStrokeRef.current];
    currentStrokeRef.current = [];
    if (drawn.length === 0) return;

    if (!validationMode || !charData || expectedMedianCanvas.length < 2) {
      setCompletedStrokes((prev) => [
        ...prev,
        { points: drawn, strokeIndex: prev.length, score: 100 },
      ]);
      setFeedback({
        tone: "idle",
        message: `${completedStrokes.length + 1} traços no modo livre.`,
      });
      return;
    }

    const result = validateUserStroke(drawn, expectedMedianCanvas, CANVAS_SIZE);

    if (result.valid) {
      const nextCompleted: CompletedStroke[] = [
        ...completedStrokes,
        { points: drawn, strokeIndex: currentStrokeIdx, score: result.score },
      ];
      setCompletedStrokes(nextCompleted);
      setMistakesOnCurrent(0);

      setFlashStroke({ points: drawn, color: "#22C55E" });
      window.setTimeout(() => setFlashStroke(null), 360);

      if (nextCompleted.length >= totalExpectedStrokes) {
        const avgScore = Math.round(
          nextCompleted.reduce((acc, s) => acc + s.score, 0) / nextCompleted.length
        );
        if (soundEnabled) playStrokeFeedbackSound("complete");

        const hasNextCharInWord = charIndex + 1 < chars.length;
        const nextLabel = autoAdvanceEnabled
          ? hasNextCharInWord
            ? `Avançando para "${chars[charIndex + 1]}"...`
            : "Avançando para o próximo caractere..."
          : "Excelente! Clique em Próximo quando quiser continuar.";

        setFeedback({
          tone: "complete",
          message: `Caractere "${activeChar}" concluído com ${avgScore}% de precisão!`,
        });
        setSuccessOverlay({
          char: activeChar,
          score: avgScore,
          nextLabel,
        });
        onCharacterComplete?.(activeChar, avgScore);

        if (autoAdvanceEnabled) {
          clearAutoAdvanceTimer();
          autoAdvanceTimerRef.current = window.setTimeout(() => {
            setSuccessOverlay(null);
            if (hasNextCharInWord) {
              setCharIndex((prev) => prev + 1);
            } else {
              onAutoAdvanceNextRef.current?.();
            }
          }, AUTO_ADVANCE_DELAY_MS);
        }
      } else {
        if (soundEnabled) playStrokeFeedbackSound("success");
        setFeedback({
          tone: "success",
          message: `${result.reasonPt} Próximo: traço ${nextCompleted.length + 1} de ${totalExpectedStrokes}.`,
        });
      }
    } else {
      setMistakesOnCurrent((m) => m + 1);
      if (soundEnabled) playStrokeFeedbackSound("error");

      setFlashStroke({ points: drawn, color: "#EF4444" });
      window.setTimeout(() => setFlashStroke(null), 520);

      setFeedback({ tone: "error", message: result.reasonPt });

      logError({
        category: "stroke",
        hanzi: activeChar,
        detail: `Erro no traço ${currentStrokeIdx + 1}: ${result.reasonPt}`,
        grammarTag: `Caligrafia · ${activeChar}`,
      });
    }
  };

  const handleAnimateStrokes = () => {
    if (!charData || charData.strokes.length === 0) return;
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);

    let step = 0;
    const runStep = () => {
      if (step >= charData.strokes.length) {
        setAnimatingIndex(null);
        return;
      }
      setAnimatingIndex(step);
      step += 1;
      animTimerRef.current = window.setTimeout(runStep, 650);
    };
    runStep();
  };

  const handleUndo = () => {
    clearAutoAdvanceTimer();
    setSuccessOverlay(null);
    setCompletedStrokes((prev) => prev.slice(0, -1));
    setMistakesOnCurrent(0);
  };

  const handleClear = () => {
    clearAutoAdvanceTimer();
    setSuccessOverlay(null);
    setCompletedStrokes([]);
    setFlashStroke(null);
    setMistakesOnCurrent(0);
    setMemoryRevealed(false);
    setFeedback({
      tone: "idle",
      message:
        totalExpectedStrokes > 0 && validationMode
          ? `Traço 1 de ${totalExpectedStrokes} · Comece no ponto azul.`
          : "Lousa limpa. Pronto para escrever.",
    });
  };

  const encodedMedians = useMemo(() => {
    if (!expectedMedianCanvas.length) return "";
    return JSON.stringify(
      expectedMedianCanvas.map((p) => [Math.round(p.x), Math.round(p.y)])
    );
  }, [expectedMedianCanvas]);

  return (
    <div className="w-full flex flex-col items-center space-y-5">
      {/* Top Canvas Toolbar */}
      <div className="w-full max-w-[460px] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {chars.length > 1 && (
            <div className="inline-flex items-center gap-1 p-1 bg-[#F4F4F7] dark:bg-[#1E1E24] rounded-full border border-[#ECECF0] dark:border-white/[0.08]">
              {chars.map((c, idx) => (
                <button
                  key={`${c}-${idx}`}
                  type="button"
                  onClick={() => setCharIndex(idx)}
                  className={`w-8 h-8 rounded-full font-hanzi text-sm font-bold transition-colors cursor-pointer ${
                    charIndex === idx
                      ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418]"
                      : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex items-center gap-1.5">
            <span className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7] tabular-nums">
              {validationMode && totalExpectedStrokes > 0
                ? `Traço ${Math.min(currentStrokeIdx, totalExpectedStrokes)} / ${totalExpectedStrokes}`
                : `${completedStrokes.length} traços`}
              {loadingCharData ? " · carregando..." : ""}
            </span>
            <HelpTooltip
              title="Caligrafia com Pressão & Auto-Avanço"
              content="Use mesa digitalizadora, Apple Pencil, dedo ou mouse. Cada traço é validado em tempo real e, ao acertar o caractere, o app avança automaticamente após 1,5s."
              side="bottom"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-1 bg-[#F4F4F7] dark:bg-[#1E1E24] rounded-full border border-[#ECECF0] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setValidationMode(true);
                handleClear();
              }}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                validationMode
                  ? "bg-white dark:bg-[#2A2A33] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                  : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Validar
            </button>
            <button
              type="button"
              onClick={() => {
                setValidationMode(false);
                handleClear();
              }}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                !validationMode
                  ? "bg-white dark:bg-[#2A2A33] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                  : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Livre
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? "Silenciar sons de traço" : "Ativar sons de traço"}
            className="p-2 rounded-full bg-white dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F4F4F7] dark:hover:bg-[#24242C] transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Large Centered Calligraphy Surface (Crisp Paper Sheet) */}
      <div
        className={`relative w-full max-w-[460px] aspect-square rounded-[24px] border-2 bg-white overflow-hidden shadow-sm transition-colors ${
          feedback.tone === "error"
            ? "border-[#EF4444]"
            : feedback.tone === "complete" || feedback.tone === "success"
              ? "border-[#4CE0B3]"
              : "border-[#ECECF0] dark:border-white/15"
        }`}
      >
        <canvas
          ref={canvasRef}
          data-testid="tian-zi-ge-canvas"
          data-active-char={activeChar}
          data-strokes={completedStrokes.length}
          data-expected-strokes={totalExpectedStrokes}
          data-next-median={encodedMedians}
          data-pressure={livePressurePct}
          data-validation-mode={validationMode ? "validated" : "free"}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none cursor-crosshair block"
        />

        {memoryMode && !memoryRevealed && !successOverlay && (
          <span className="pointer-events-none absolute top-4 left-4 px-3 py-1 rounded-full bg-[#EEF1FF] border border-[#5B7CFA]/30 text-[#5B7CFA] text-xs font-semibold">
            Modo Memória
          </span>
        )}

        {/* Green Check Success Overlay + 1.5s Auto-Advance Progress */}
        <AnimatePresence>
          {successOverlay && (
            <motion.div
              data-testid="canvas-success-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 z-10 bg-white/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center"
            >
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 360, damping: 22 }}
                className="w-20 h-20 rounded-full bg-[#4CE0B3] text-[#141418] flex items-center justify-center shadow-lg shadow-[#4CE0B3]/25"
              >
                <Check className="w-10 h-10 stroke-[3]" />
              </motion.div>

              <motion.div
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.08 }}
                className="mt-4 space-y-1"
              >
                <p className="font-display text-2xl font-extrabold text-[#141418]">
                  Perfeito!{" "}
                  <span className="font-hanzi text-[#15805D]">{successOverlay.char}</span>
                </p>
                <p className="text-sm font-semibold text-[#15805D] tabular-nums">
                  {successOverlay.score}% de precisão nos traços
                </p>
                <p className="text-xs text-[#6E6E77] pt-1">
                  {successOverlay.nextLabel}
                </p>
              </motion.div>

              {autoAdvanceEnabled && (
                <div className="w-48 h-1.5 bg-[#ECECF0] rounded-full overflow-hidden mt-5">
                  <motion.div
                    initial={{ width: "0%" }}
                    animate={{ width: "100%" }}
                    transition={{
                      duration: AUTO_ADVANCE_DELAY_MS / 1000,
                      ease: "linear",
                    }}
                    className="h-full manda-aura-gradient rounded-full"
                  />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Feedback Banner + Pressure Readout */}
      <div className="w-full max-w-[460px] space-y-3">
        <div
          role="status"
          aria-live="polite"
          className={`rounded-[16px] px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 transition-colors border ${
            feedback.tone === "error"
              ? "bg-[#FEF2F2] dark:bg-[#2A1417] border-[#FECACA] dark:border-[#7F1D1D]/60 text-[#B91C1C] dark:text-[#FCA5A5]"
              : feedback.tone === "complete"
                ? "bg-[#E6FAF3] dark:bg-[#122D26] border-[#4CE0B3]/40 text-[#15805D] dark:text-[#4CE0B3] font-semibold"
                : feedback.tone === "success"
                  ? "bg-[#E6FAF3] dark:bg-[#122D26] border-[#4CE0B3]/40 text-[#15805D] dark:text-[#4CE0B3]"
                  : "bg-[#F8F8FA] dark:bg-[#1E1E24] border-[#ECECF0] dark:border-white/[0.08] text-[#6E6E77] dark:text-[#9898A2]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.tone === "error" ? (
              <XCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
            ) : feedback.tone === "complete" || feedback.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4CE0B3]" />
            ) : (
              <PenTool className="w-3.5 h-3.5 shrink-0 text-[#5B7CFA]" />
            )}
            <span>{feedback.message}</span>
          </span>

          <span className="text-[11px] font-semibold tabular-nums shrink-0 opacity-80">
            {lastPointerType === "pen" ? "Caneta" : "Pressão"} {livePressurePct}%
          </span>
        </div>

        {/* Clean Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMemoryMode(false);
                setShowGuide((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                !memoryMode && showGuide
                  ? "bg-[#EEF1FF] dark:bg-[#202642] text-[#5B7CFA] dark:text-[#8BA3FF] border-[#5B7CFA]/40"
                  : "bg-white dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
              }`}
            >
              {showGuide ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              Guia
            </button>

            <button
              type="button"
              onClick={handleAnimateStrokes}
              disabled={!charData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Animar Ordem
            </button>

            <button
              type="button"
              onClick={() => {
                setMemoryMode((v) => !v);
                setMemoryRevealed(false);
                handleClear();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                memoryMode
                  ? "bg-[#EEF1FF] dark:bg-[#202642] text-[#5B7CFA] dark:text-[#8BA3FF] border-[#5B7CFA]/40"
                  : "bg-white dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Memória
            </button>

            <button
              type="button"
              onClick={() => setAutoAdvanceEnabled((v) => !v)}
              aria-pressed={autoAdvanceEnabled}
              title="Avançar automaticamente para o próximo caractere após acertar"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                autoAdvanceEnabled
                  ? "bg-[#E6FAF3] dark:bg-[#122D26] text-[#15805D] dark:text-[#4CE0B3] border-[#4CE0B3]/40"
                  : "bg-white dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] border-[#ECECF0] dark:border-white/[0.08]"
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              Auto-avanço
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={completedStrokes.length === 0}
              onClick={handleUndo}
              aria-label="Desfazer último traço"
              className="p-2 rounded-full bg-white dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F4F4F7] dark:hover:bg-[#24242C] disabled:opacity-35 transition-colors cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={completedStrokes.length === 0}
              onClick={handleClear}
              aria-label="Limpar lousa"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] text-xs font-semibold hover:bg-[#F4F4F7] dark:hover:bg-[#24242C] disabled:opacity-35 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar
            </button>
          </div>
        </div>

        {memoryMode && (
          <button
            type="button"
            onClick={() => setMemoryRevealed((v) => !v)}
            className="w-full py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            {memoryRevealed
              ? "Ocultar modelo e tentar de novo"
              : `Revelar modelo "${activeChar}" e comparar`}
          </button>
        )}
      </div>
    </div>
  );
}
