import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GripVertical,
  Headphones,
  Loader2,
  PenTool,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import {
  ExamResult,
  ExamSection,
  GeneratedExam,
  HSKLevel,
  WritingEvaluation,
} from "../../types";
import {
  evaluateWritingResponse,
  generateHSKExam,
} from "../../services/geminiService";
import { buildNonRepeatingCuratedExam } from "../../data/seedHSK";
import { HSK3_BANDS, getHSK3BandMeta } from "../../data/hsk3Meta";
import { gradeExamSubmission } from "../../services/adaptiveEngine";
import { extractErrorMessage } from "../../services/examParser";
import { prepareExamQuestions } from "../../services/quizEngine";
import { FloatingSticker, LayeredFolderTabs } from "../../components/motion/KineticText";
import { AudioPlayer } from "../../components/ui/AudioPlayer";
import { SmartHanziText } from "../../components/ui/SmartHanziText";
import { PinyinControl } from "../../components/ui/PinyinControl";
import { ExamResultsView } from "./ExamResultsView";

const LOADING_MESSAGES = [
  "Calibrando questões para o padrão HSK 3.0...",
  "Estruturando diálogos autênticos de Audição (听力)...",
  "Montando lacunas, associação Hanzi–Pinyin e ordenação...",
  "Injetando reforço para seus pontos fracos recentes...",
];

const SECTION_META: Record<ExamSection, { label: string; cn: string; icon: React.ReactNode }> = {
  listening: { label: "Audição", cn: "听力", icon: <Headphones className="w-4 h-4" /> },
  reading: { label: "Leitura", cn: "阅读", icon: <BookOpen className="w-4 h-4" /> },
  writing: { label: "Escrita & Estrutura", cn: "书写", icon: <PenTool className="w-4 h-4" /> },
};

const QUESTION_TYPE_LABELS: Record<string, string> = {
  true_false: "Compreensão Auditiva · V/F",
  mcq: "Múltipla Escolha",
  dialogue_match: "Diálogo",
  fill_blank: "Preencher Lacuna",
  hanzi_pinyin_match: "Associação Hanzi → Pinyin",
  word_order: "Ordenar Frase (Arrastar e Soltar)",
  guided_writing: "Escrita Guiada",
};

interface DragTokenPayload {
  source: "bank" | "placed";
  tokenIdx: number;
  fromPosition?: number;
}

export function ExamModule() {
  const {
    profile,
    knownWords,
    examPreset,
    clearExamPreset,
    recordExamResult,
    setRoute,
    showToast,
  } = useLearning();

  const [sourceTab, setSourceTab] = useState<"ai" | "curated">("ai");
  const [selectedLevel, setSelectedLevel] = useState<HSKLevel>(profile.targetHSK);
  const [examMode, setExamMode] = useState<"quick" | "full" | "adaptive">("adaptive");
  const [focusSection, setFocusSection] = useState<"all" | ExamSection>("all");
  const [strictMode, setStrictMode] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Session deduplication trackers (no repeated questions across runs)
  const seenCuratedIdsRef = useRef<Set<string>>(new Set());
  const seenAiPromptsRef = useRef<string[]>([]);

  // Active exam state
  const [activeExam, setActiveExam] = useState<GeneratedExam | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [wordOrderSelections, setWordOrderSelections] = useState<Record<string, number[]>>({});
  const [draggedToken, setDraggedToken] = useState<DragTokenPayload | null>(null);
  const [dropZoneActive, setDropZoneActive] = useState(false);
  const [writingEvals, setWritingEvals] = useState<Record<string, WritingEvaluation>>({});
  const [evaluatingWritingId, setEvaluatingWritingId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [examResult, setExamResult] = useState<ExamResult | null>(null);

  // Apply preset if navigated from Home or Progress
  useEffect(() => {
    if (examPreset) {
      if (examPreset.level) setSelectedLevel(examPreset.level);
      if (examPreset.focus) setFocusSection(examPreset.focus);
      if (examPreset.mode) setExamMode(examPreset.mode);
      clearExamPreset();
    }
  }, [examPreset, clearExamPreset]);

  // Cycle loading messages smoothly
  useEffect(() => {
    if (!isGenerating) return;
    const timer = window.setInterval(() => {
      setLoadingMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  // Countdown timer during active exam
  useEffect(() => {
    if (!activeExam || examResult) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam, examResult]);

  const startExamSession = (exam: GeneratedExam, alreadyShuffled = false) => {
    const preparedExam: GeneratedExam = alreadyShuffled
      ? exam
      : {
          ...exam,
          questions: prepareExamQuestions(exam.questions),
        };
    setActiveExam(preparedExam);
    setCurrentIdx(0);
    setUserAnswers({});
    setWordOrderSelections({});
    setDraggedToken(null);
    setDropZoneActive(false);
    setWritingEvals({});
    setExamResult(null);
    setSecondsLeft(preparedExam.estimatedMinutes * 60);
    setErrorMsg(null);
  };

  const handleGenerateAIExam = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const recentSessions = profile.sessions.slice(-5);
      const recentAccuracy =
        recentSessions.length > 0
          ? Math.round(
              recentSessions.reduce((a, s) => a + s.accuracy, 0) / recentSessions.length
            )
          : 75;

      const levelToUse: HSKLevel =
        examMode === "adaptive" ? profile.targetHSK : selectedLevel;

      const generated = await generateHSKExam({
        hskLevel: levelToUse,
        examMode,
        focusSection,
        excludePrompts: seenAiPromptsRef.current,
        adaptiveProfile:
          examMode === "adaptive"
            ? {
                estimatedHSK: profile.estimatedHSK,
                recentAccuracy,
                skills: profile.skills,
                weakPoints: profile.weakPoints,
                knownWords: Array.from(knownWords),
              }
            : undefined,
      });

      const nextPrompts = generated.questions
        .map((q) => q.promptHanzi)
        .filter((p) => typeof p === "string" && p.trim().length > 0);
      seenAiPromptsRef.current = [...seenAiPromptsRef.current, ...nextPrompts].slice(-24);

      startExamSession(generated, false);
    } catch (err) {
      console.error("[ExamModule] Falha ao gerar simulado inédito via IA:", err);
      setErrorMsg(
        extractErrorMessage(
          err,
          "Não foi possível gerar o simulado inédito agora. Tente novamente em instantes."
        )
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartCuratedExam = () => {
    const { exam, nextSeenIds } = buildNonRepeatingCuratedExam(
      selectedLevel,
      seenCuratedIdsRef.current,
      6
    );
    seenCuratedIdsRef.current = nextSeenIds;
    startExamSession(exam, true);
  };

  const currentQuestion = activeExam?.questions[currentIdx] ?? null;

  const answeredCount = useMemo(() => {
    if (!activeExam) return 0;
    return activeExam.questions.filter((q) => (userAnswers[q.id] ?? "").trim().length > 0).length;
  }, [activeExam, userAnswers]);

  const updateWordOrderList = (qId: string, nextIndices: number[], allTokens: string[]) => {
    setWordOrderSelections((prev) => ({ ...prev, [qId]: nextIndices }));
    const assembled = nextIndices.map((i) => allTokens[i]).join("");
    setUserAnswers((ans) => ({ ...ans, [qId]: assembled }));
  };

  const handleToggleWordToken = (qId: string, tokenIndex: number, allTokens: string[]) => {
    const current = wordOrderSelections[qId] ?? [];
    const exists = current.includes(tokenIndex);
    const next = exists
      ? current.filter((i) => i !== tokenIndex)
      : [...current, tokenIndex];
    updateWordOrderList(qId, next, allTokens);
  };

  const handleDropIntoTray = (
    qId: string,
    allTokens: string[],
    targetPosition?: number
  ) => {
    if (!draggedToken) return;
    const current = [...(wordOrderSelections[qId] ?? [])];

    if (draggedToken.source === "bank") {
      if (!current.includes(draggedToken.tokenIdx)) {
        if (typeof targetPosition === "number" && targetPosition >= 0 && targetPosition <= current.length) {
          current.splice(targetPosition, 0, draggedToken.tokenIdx);
        } else {
          current.push(draggedToken.tokenIdx);
        }
        updateWordOrderList(qId, current, allTokens);
      }
    } else if (draggedToken.source === "placed") {
      const fromIdx = current.indexOf(draggedToken.tokenIdx);
      if (fromIdx !== -1) {
        current.splice(fromIdx, 1);
        const dest =
          typeof targetPosition === "number"
            ? Math.max(0, Math.min(current.length, targetPosition))
            : current.length;
        current.splice(dest, 0, draggedToken.tokenIdx);
        updateWordOrderList(qId, current, allTokens);
      }
    }

    setDraggedToken(null);
    setDropZoneActive(false);
  };

  const handleClearWordOrder = (qId: string) => {
    setWordOrderSelections((prev) => ({ ...prev, [qId]: [] }));
    setUserAnswers((prev) => ({ ...prev, [qId]: "" }));
  };

  const handleEvaluateWriting = async (qId: string) => {
    if (!activeExam) return;
    const q = activeExam.questions.find((item) => item.id === qId);
    const answer = (userAnswers[qId] ?? "").trim();
    if (!q || !answer) return;

    setEvaluatingWritingId(qId);
    try {
      const evaluation = await evaluateWritingResponse({
        userAnswer: answer,
        promptPt: q.instructionPt,
        targetWords: q.targetWords,
        hskLevel: activeExam.hskLevel,
      });
      setWritingEvals((prev) => ({ ...prev, [qId]: evaluation }));
    } catch (err) {
      showToast(
        "Avaliação IA indisponível",
        err instanceof Error ? err.message : "Usaremos correção estrutural local ao finalizar.",
        "coral"
      );
    } finally {
      setEvaluatingWritingId(null);
    }
  };

  const handleSubmitExam = async () => {
    if (!activeExam) return;

    const nextEvals = { ...writingEvals };
    for (const q of activeExam.questions) {
      if (
        q.questionType === "guided_writing" &&
        (userAnswers[q.id] ?? "").trim().length > 0 &&
        !nextEvals[q.id]
      ) {
        try {
          setEvaluatingWritingId(q.id);
          nextEvals[q.id] = await evaluateWritingResponse({
            userAnswer: userAnswers[q.id],
            promptPt: q.instructionPt,
            targetWords: q.targetWords,
            hskLevel: activeExam.hskLevel,
          });
        } catch {
          // Graceful local fallback handled inside gradeExamSubmission
        } finally {
          setEvaluatingWritingId(null);
        }
      }
    }
    setWritingEvals(nextEvals);

    const graded = gradeExamSubmission(
      activeExam.questions,
      userAnswers,
      nextEvals,
      activeExam.title,
      activeExam.hskLevel
    );
    setExamResult(graded);
    recordExamResult(graded);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // ==================== RESULTS SCREEN ====================
  if (activeExam && examResult) {
    return (
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-20">
        <ExamResultsView
          exam={activeExam}
          result={examResult}
          onNewExam={() => {
            setActiveExam(null);
            setExamResult(null);
          }}
          onGoToStats={() => setRoute("stats")}
        />
      </div>
    );
  }

  // ==================== ACTIVE EXAM WORKSPACE ====================
  if (activeExam && currentQuestion) {
    const secMeta = SECTION_META[currentQuestion.section];
    const isLast = currentIdx === activeExam.questions.length - 1;
    const isPinyinMatch = currentQuestion.questionType === "hanzi_pinyin_match";
    const bandMeta = getHSK3BandMeta(activeExam.hskLevel);
    const isChoiceQuestion =
      currentQuestion.questionType === "mcq" ||
      currentQuestion.questionType === "true_false" ||
      currentQuestion.questionType === "dialogue_match" ||
      currentQuestion.questionType === "fill_blank" ||
      isPinyinMatch;

    return (
      <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-8 pb-20 space-y-6">
        {/* Top Exam Status Bar */}
        <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveExam(null)}
              aria-label="Sair do simulado"
              className="p-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] hover:text-[#5B7CFA] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7] truncate">
                {activeExam.title}
              </h2>
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                Questão {currentIdx + 1} de {activeExam.questions.length} ·{" "}
                {answeredCount} respondidas · {bandMeta.labelPt} ({bandMeta.rangeLabel})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {strictMode ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                <ShieldCheck className="w-4 h-4" />
                Modo Prova Rigorosa
              </span>
            ) : (
              <PinyinControl compact layoutId="exam-pinyin-pill" />
            )}

            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/15 border border-[#5B7CFA]/25 text-[#5B7CFA] text-xs font-bold tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {formatTimer(secondsLeft)}
            </div>
          </div>
        </div>

        {/* Question Stepper Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {activeExam.questions.map((q, i) => {
            const isCurrent = i === currentIdx;
            const isAnswered = (userAnswers[q.id] ?? "").trim().length > 0;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(i)}
                aria-label={`Ir para questão ${i + 1}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  isCurrent
                    ? "w-10 bg-[#5B7CFA]"
                    : isAnswered
                      ? "w-6 bg-[#4CE0B3]"
                      : "w-6 bg-[#ECECF0] dark:bg-[#262630] hover:bg-[#D1D5DB] dark:hover:bg-[#3A3A48]"
                }`}
              />
            );
          })}
        </div>

        {/* Question Card (No overflow-hidden so popovers never clip) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2 }}
            data-testid="active-quiz-question"
            data-question-type={currentQuestion.questionType}
            className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-2 text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                <span className="p-1.5 rounded-full bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/15 text-[#5B7CFA]">
                  {secMeta.icon}
                </span>
                <span>
                  {secMeta.label} ({secMeta.cn})
                </span>
                <span className="px-3 py-0.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[11px] font-semibold text-[#141418] dark:text-[#E5E5EA]">
                  {QUESTION_TYPE_LABELS[currentQuestion.questionType] ?? currentQuestion.questionType}
                </span>
                <span className="text-[#6E6E77] dark:text-[#9898A2] font-normal">· {currentQuestion.grammarTag}</span>
              </div>
            </div>

            <p className="text-sm font-medium text-[#141418] dark:text-[#E5E5EA] break-words">
              {currentQuestion.instructionPt}
            </p>

            {/* Listening Player */}
            {currentQuestion.section === "listening" && currentQuestion.audioScript && (
              <AudioPlayer
                text={currentQuestion.audioScript}
                maxPlays={2}
                allowUnlock={!strictMode}
                label={`Áudio Oficial HSK ${activeExam.hskLevel}`}
              />
            )}

            {/* Main Prompt Area */}
            {isPinyinMatch ? (
              <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-6 sm:p-8 text-center space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E77] dark:text-[#9898A2]">
                  Identifique o Pinyin e os tons corretos
                </p>
                <div className="flex justify-center">
                  <SmartHanziText
                    segments={currentQuestion.segments}
                    fallbackText={currentQuestion.promptHanzi}
                    strictMode={true}
                    hidePinyinOverride={true}
                    size="xl"
                  />
                </div>
                {currentQuestion.promptTranslation && (
                  <p className="text-sm font-medium text-[#6E6E77] dark:text-[#9898A2] pt-1">
                    Significado:{" "}
                    <strong className="text-[#141418] dark:text-[#F5F5F7]">
                      {currentQuestion.promptTranslation}
                    </strong>
                  </p>
                )}
              </div>
            ) : currentQuestion.questionType === "word_order" ? (
              <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-5 sm:p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B7CFA]">
                  连词成句 · Ordene os blocos abaixo
                </p>
                <p className="text-base sm:text-lg font-bold text-[#141418] dark:text-[#F5F5F7] break-words">
                  {currentQuestion.promptHanzi}
                </p>
              </div>
            ) : (
              <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-5 sm:p-6">
                <SmartHanziText
                  segments={currentQuestion.segments}
                  fallbackText={currentQuestion.promptHanzi}
                  strictMode={strictMode}
                  size="lg"
                />
              </div>
            )}

            {/* Answer Interaction Area: MCQ, T/F, Fill Blank, Hanzi-Pinyin Match */}
            {isChoiceQuestion && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(currentQuestion.options ?? []).map((opt, optIdx) => {
                  const selected = userAnswers[currentQuestion.id] === opt;
                  const letter = ["A", "B", "C", "D"][optIdx] ?? "";
                  return (
                    <button
                      key={`${opt}-${optIdx}`}
                      type="button"
                      data-testid={`quiz-option-${optIdx}`}
                      onClick={() =>
                        setUserAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.id]: opt,
                        }))
                      }
                      className={`p-4 sm:p-5 rounded-[20px] text-left border transition-all cursor-pointer flex items-center gap-3.5 ${
                        selected
                          ? "bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/18 text-[#141418] dark:text-[#F5F5F7] border-[#5B7CFA] ring-1 ring-[#5B7CFA]"
                          : "bg-white dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          selected
                            ? "bg-[#5B7CFA] text-white"
                            : "bg-[#F2F2F5] dark:bg-[#2A2A34] text-[#141418] dark:text-[#E5E5EA]"
                        }`}
                      >
                        {currentQuestion.questionType === "true_false"
                          ? optIdx === 0
                            ? "对"
                            : "错"
                          : letter}
                      </span>
                      <span
                        className={`${
                          isPinyinMatch ? "font-sans tracking-wide" : "font-hanzi"
                        } text-base font-semibold leading-snug break-words`}
                      >
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Word Order (连词成句) — Drag-and-Drop + Click-to-Toggle */}
            {currentQuestion.questionType === "word_order" && (
              <div className="space-y-4">
                <div
                  data-testid="word-order-dropzone"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropZoneActive(true);
                  }}
                  onDragLeave={() => setDropZoneActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropIntoTray(
                      currentQuestion.id,
                      currentQuestion.scrambledTokens ?? []
                    );
                  }}
                  className={`rounded-[20px] p-4 min-h-[82px] flex flex-wrap items-center gap-2 border-2 border-dashed transition-colors ${
                    dropZoneActive
                      ? "bg-[#5B7CFA]/10 border-[#5B7CFA]"
                      : "bg-[#F8F8FA] dark:bg-[#1E1E24] border-[#D8D8E0] dark:border-white/15"
                  }`}
                >
                  {(wordOrderSelections[currentQuestion.id] ?? []).length === 0 ? (
                    <span className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                      Arraste e solte os blocos aqui (ou clique neles abaixo) na ordem correta para formar a frase...
                    </span>
                  ) : (
                    (wordOrderSelections[currentQuestion.id] ?? []).map((tokenIdx, pos) => {
                      const token = currentQuestion.scrambledTokens?.[tokenIdx] ?? "";
                      return (
                        <button
                          key={`picked-${tokenIdx}`}
                          type="button"
                          draggable
                          data-testid={`placed-token-${pos}`}
                          onDragStart={() =>
                            setDraggedToken({
                              source: "placed",
                              tokenIdx,
                              fromPosition: pos,
                            })
                          }
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDropIntoTray(
                              currentQuestion.id,
                              currentQuestion.scrambledTokens ?? [],
                              pos
                            );
                          }}
                          onDragEnd={() => {
                            setDraggedToken(null);
                            setDropZoneActive(false);
                          }}
                          onClick={() =>
                            handleToggleWordToken(
                              currentQuestion.id,
                              tokenIdx,
                              currentQuestion.scrambledTokens ?? []
                            )
                          }
                          title="Arraste para reordenar ou clique para remover"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] font-hanzi text-base font-semibold cursor-grab active:cursor-grabbing hover:opacity-90 shadow-xs"
                        >
                          <GripVertical className="w-3.5 h-3.5 opacity-70" />
                          <span>{token}</span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {(currentQuestion.scrambledTokens ?? []).map((token, tIdx) => {
                      const used = (wordOrderSelections[currentQuestion.id] ?? []).includes(tIdx);
                      return (
                        <button
                          key={`bank-${tIdx}`}
                          type="button"
                          disabled={used}
                          draggable={!used}
                          data-testid={`bank-token-${tIdx}`}
                          onDragStart={() =>
                            setDraggedToken({ source: "bank", tokenIdx: tIdx })
                          }
                          onDragEnd={() => {
                            setDraggedToken(null);
                            setDropZoneActive(false);
                          }}
                          onClick={() =>
                            handleToggleWordToken(
                              currentQuestion.id,
                              tIdx,
                              currentQuestion.scrambledTokens ?? []
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full font-hanzi text-base font-semibold border transition-all ${
                            used
                              ? "opacity-30 bg-[#F2F2F5] dark:bg-[#1E1E24] border-transparent cursor-not-allowed text-[#6E6E77]"
                              : "bg-white dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA] hover:text-[#5B7CFA] cursor-grab active:cursor-grabbing shadow-xs"
                          }`}
                        >
                          {!used && <GripVertical className="w-3.5 h-3.5 text-[#9898A2]" />}
                          <span>{token}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleClearWordOrder(currentQuestion.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Limpar ordem
                  </button>
                </div>
              </div>
            )}

            {/* Guided Writing */}
            {currentQuestion.questionType === "guided_writing" && (
              <div className="space-y-4">
                {currentQuestion.targetWords && currentQuestion.targetWords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                      Palavras-alvo:
                    </span>
                    {currentQuestion.targetWords.map((w) => (
                      <span
                        key={w}
                        className="px-3 py-1 rounded-full bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/18 border border-[#5B7CFA]/25 text-[#5B7CFA] font-hanzi font-bold text-sm"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                )}

                <textarea
                  rows={3}
                  value={userAnswers[currentQuestion.id] ?? ""}
                  onChange={(e) =>
                    setUserAnswers((prev) => ({
                      ...prev,
                      [currentQuestion.id]: e.target.value,
                    }))
                  }
                  placeholder="Digite sua frase em Chinês Simplificado aqui (ex: 我每天练习写汉字。)"
                  aria-label="Sua resposta escrita em Chinês"
                  className="w-full rounded-[20px] bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] p-4 font-hanzi text-lg text-[#141418] dark:text-[#F5F5F7] placeholder:font-sans placeholder:text-sm placeholder:text-[#6E6E77] dark:placeholder:text-[#9898A2] focus:border-[#5B7CFA] focus:bg-white dark:focus:bg-[#16161B] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={
                      !(userAnswers[currentQuestion.id] ?? "").trim() ||
                      evaluatingWritingId === currentQuestion.id
                    }
                    onClick={() => void handleEvaluateWriting(currentQuestion.id)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 border border-[#5B7CFA]/30 text-[#5B7CFA] text-xs font-bold hover:bg-[#5B7CFA] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {evaluatingWritingId === currentQuestion.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Avaliar frase agora com IA
                  </button>
                </div>

                {writingEvals[currentQuestion.id] && (
                  <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] p-4 border border-[#ECECF0] dark:border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span
                        className={
                          writingEvals[currentQuestion.id].isCorrect
                            ? "text-[#10B981] dark:text-[#4CE0B3]"
                            : "text-[#DC2626] dark:text-[#F87171]"
                        }
                      >
                        Nota da Escrita: {writingEvals[currentQuestion.id].score}/100
                      </span>
                      <span className="text-[#6E6E77] dark:text-[#9898A2]">Correção IA</span>
                    </div>
                    <p className="text-sm text-[#141418] dark:text-[#F5F5F7]">
                      <strong className="font-hanzi text-base mr-2">
                        {writingEvals[currentQuestion.id].correctedHanzi}
                      </strong>
                      <span className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                        ({writingEvals[currentQuestion.id].correctedPinyin})
                      </span>
                    </p>
                    <p className="text-xs text-[#6E6E77] dark:text-[#C8C8D0] leading-relaxed break-words">
                      {writingEvals[currentQuestion.id].feedbackPt}
                    </p>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] text-sm font-semibold disabled:opacity-35 hover:bg-[#F8F8FA] dark:hover:bg-[#1E1E24] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Anterior
          </button>

          {isLast ? (
            <button
              type="button"
              disabled={evaluatingWritingId !== null}
              onClick={() => void handleSubmitExam()}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#4CE0B3] text-[#141418] text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
            >
              {evaluatingWritingId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Corrigindo Escrita...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Finalizar e Corrigir Prova
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setCurrentIdx((i) => Math.min(activeExam.questions.length - 1, i + 1))
              }
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
            >
              Próxima Questão
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== EXAM CONFIGURATOR (HSK 3.0 · 1–9) ====================
  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-16 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#5B7CFA]">
            Novo HSK 3.0 (Níveis 1–9) · Audição, Leitura, Pinyin e Escrita
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            Simulados no padrão HSK 3.0
          </h1>
          <p className="text-sm text-[#6E6E77] dark:text-[#9898A2]">
            Questões inéditas com alternativas embaralhadas, associação Hanzi–Pinyin, ordenação por
            arrastar e soltar e áudio nativo em mandarim.
          </p>
        </div>
      </div>

      <LayeredFolderTabs
        layoutIdPrefix="exam-source-tab"
        activeTab={sourceTab}
        onChange={setSourceTab}
        tabs={[
          { id: "ai", label: "Gerador Infinito com IA" },
          { id: "curated", label: "Simulado Curado Instantâneo" },
        ]}
      >
        {sourceTab === "ai" ? (
          <div className="space-y-7">
            {/* Step 1: Study Mode Trio */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch pt-2">
              {(
                [
                  {
                    id: "quick",
                    title: "Simulado Rápido",
                    desc: "7 a 9 questões variadas em ritmo diário (~10 min).",
                    highlight: false,
                  },
                  {
                    id: "adaptive",
                    title: `Adaptativo i+1 (HSK ${profile.estimatedHSK.toFixed(1)})`,
                    desc: `Calibrado com seus pontos fracos (${profile.weakPoints[0] || "geral"}) e vocabulário dominado.`,
                    highlight: true,
                  },
                  {
                    id: "full",
                    title: "Simulado Completo",
                    desc: "Exame estendido cobrindo todas as seções cronometradas (~18 min).",
                    highlight: false,
                  },
                ] as const
              ).map((m) => {
                const active = examMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setExamMode(m.id)}
                    className={`relative rounded-[20px] p-5 text-left transition-all cursor-pointer border ${
                      active
                        ? "bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/16 text-[#141418] dark:text-[#F5F5F7] border-[#5B7CFA] shadow-xs"
                        : "bg-white dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                    }`}
                  >
                    {m.highlight && (
                      <div className="absolute -top-3 right-4">
                        <FloatingSticker rotate={2} colorClass="bg-[#4CE0B3] text-[#141418]">
                          Recomendado
                        </FloatingSticker>
                      </div>
                    )}
                    <p
                      className={`font-display text-base font-bold mb-1.5 ${
                        active ? "text-[#5B7CFA]" : "text-[#141418] dark:text-[#F5F5F7]"
                      }`}
                    >
                      {m.title}
                    </p>
                    <p className="text-xs leading-relaxed text-[#6E6E77] dark:text-[#9898A2]">
                      {m.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Step 2: HSK 3.0 Level (1–9 grouped in 3 bands) + Focus Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white dark:bg-[#16161B] rounded-[20px] p-5 border border-[#ECECF0] dark:border-white/[0.08] space-y-3">
                <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                  Nível HSK 3.0 da Prova{" "}
                  {examMode === "adaptive" && "(auto-calibrado pelo seu perfil)"}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {HSK3_BANDS.map((band) => {
                    const effectiveLevel =
                      examMode === "adaptive" ? profile.targetHSK : selectedLevel;
                    return (
                      <div
                        key={band.id}
                        className="p-3 rounded-2xl bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#141418] dark:text-[#E5E5EA]">
                          <span>{band.labelPt}</span>
                          <span className="text-[#6E6E77] dark:text-[#9898A2] font-hanzi">
                            {band.cn}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {band.levels.map((lvl) => {
                            const active = effectiveLevel === lvl;
                            return (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => {
                                  setSelectedLevel(lvl);
                                  if (examMode === "adaptive") setExamMode("quick");
                                }}
                                className={`py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                  active
                                    ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                                    : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#E5E5EA] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                                }`}
                              >
                                {lvl}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-[#16161B] rounded-[20px] p-5 border border-[#ECECF0] dark:border-white/[0.08] space-y-3">
                <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                  Foco das Seções
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "all", label: "Completo" },
                      { id: "listening", label: "Audição 听力" },
                      { id: "reading", label: "Leitura & Pinyin" },
                      { id: "writing", label: "Escrita 书写" },
                    ] as const
                  ).map((sec) => {
                    const active = focusSection === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setFocusSection(sec.id)}
                        className={`py-2.5 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                            : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#E5E5EA] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Strict Mode Toggle + Generate Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#ECECF0] dark:border-white/[0.08]">
              <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={strictMode}
                  onChange={(e) => setStrictMode(e.target.checked)}
                  className="w-4 h-4 accent-[#5B7CFA] rounded"
                />
                <span className="text-sm font-medium text-[#141418] dark:text-[#F5F5F7]">
                  Modo Prova Rigorosa{" "}
                  <span className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                    (bloqueia consulta de Pinyin até a revisão final)
                  </span>
                </span>
              </label>

              <button
                type="button"
                data-testid="generate-ai-exam-btn"
                disabled={isGenerating}
                onClick={() => void handleGenerateAIExam()}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity shadow-xs cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {LOADING_MESSAGES[loadingMsgIdx]}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Gerar Simulado Inédito
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {isGenerating && (
              <div className="bg-white dark:bg-[#16161B] rounded-[20px] p-6 border border-[#ECECF0] dark:border-white/[0.08] space-y-3 animate-pulse">
                <div className="h-4 w-52 bg-[#F2F2F5] dark:bg-[#1E1E24] rounded-full" />
                <div className="h-14 w-full bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-2xl" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-12 bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-2xl" />
                  <div className="h-12 bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-2xl" />
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                data-testid="ai-exam-error-banner"
                className="bg-[#FEF2F2] dark:bg-[#2A1417] border border-[#FECACA] dark:border-[#7F1D1D]/60 rounded-[22px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 text-sm text-[#141418] dark:text-[#F5F5F7]">
                  <AlertCircle className="w-5 h-5 text-[#DC2626] dark:text-[#F87171] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Não foi possível gerar via IA agora</p>
                    <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-0.5 break-words">
                      {errorMsg}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void handleGenerateAIExam()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Tentar novamente
                  </button>
                  <button
                    type="button"
                    onClick={handleStartCuratedExam}
                    className="px-4 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/10 text-[#141418] dark:text-[#F5F5F7] text-xs font-semibold hover:border-[#5B7CFA] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Simulado Curado Offline
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Instant Curated Offline Exam Tab (HSK 3.0 · 1–9) */
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#16161B] rounded-[20px] p-6 border border-[#ECECF0] dark:border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
                  Simulado Curado HSK 3.0 (Audição, Lacunas, Hanzi–Pinyin & Arrastar)
                </h3>
                <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                  Início instantâneo com alternativas embaralhadas a cada rodada e banco
                  anti-repetição cobrindo as 3 faixas oficiais: Iniciante (1–3), Intermediário
                  (4–6) e Avançado (7–9).
                </p>
              </div>
              <button
                type="button"
                data-testid="start-curated-exam-btn"
                onClick={handleStartCuratedExam}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Iniciar Agora (HSK {selectedLevel})
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {HSK3_BANDS.map((band) => (
                <div
                  key={band.id}
                  className="bg-white dark:bg-[#16161B] rounded-[20px] p-4 border border-[#ECECF0] dark:border-white/[0.08] space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                    <span>
                      {band.labelPt} · {band.rangeLabel}
                    </span>
                    <span className="font-hanzi text-[#6E6E77] dark:text-[#9898A2]">{band.cn}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {band.levels.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelectedLevel(lvl)}
                        className={`py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          selectedLevel === lvl
                            ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                            : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#E5E5EA] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                        }`}
                      >
                        HSK {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </LayeredFolderTabs>
    </div>
  );
}
