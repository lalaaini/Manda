import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Compass, RotateCcw, X } from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { DIAGNOSTIC_POOL } from "../../data/seedHSK";
import { HSKLevel } from "../../types";
import {
  computeDiagnosticNextLevel,
  estimateHSKFromDiagnostic,
} from "../../services/adaptiveEngine";
import { ALL_HSK3_LEVELS, HSK3_LEVELS_META } from "../../data/hsk3Meta";
import { shuffleArray } from "../../services/quizEngine";
import { SmartHanziText } from "./SmartHanziText";

const HSK_DESCRIPTIONS: Record<HSKLevel, { title: string; band: string; words: string; desc: string }> =
  HSK3_LEVELS_META.reduce(
    (acc, item) => {
      acc[item.level] = {
        title: `HSK ${item.level} · ${item.bandLabelPt}`,
        band: item.bandCn,
        words: item.wordsLabel,
        desc: item.shortDescPt,
      };
      return acc;
    },
    {} as Record<HSKLevel, { title: string; band: string; words: string; desc: string }>
  );

export function DiagnosticModal() {
  const {
    diagnosticOpen,
    setDiagnosticOpen,
    profile,
    completeOnboarding,
    setManualHSKLevel,
  } = useLearning();

  const [mode, setMode] = useState<"adaptive" | "manual">("adaptive");
  const [step, setStep] = useState(0);
  const [currentLevel, setCurrentLevel] = useState<HSKLevel>(2);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [answers, setAnswers] = useState<
    Array<{ level: HSKLevel; isCorrect: boolean; grammarTag: string }>
  >([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [finishedEstimate, setFinishedEstimate] = useState<number | null>(null);

  const currentQuestion = useMemo(() => {
    const unused = DIAGNOSTIC_POOL.filter((q) => !usedIds.includes(q.id));
    const chosen =
      unused.length === 0
        ? DIAGNOSTIC_POOL[0]
        : [...unused].sort(
            (a, b) => Math.abs(a.level - currentLevel) - Math.abs(b.level - currentLevel)
          )[0];
    return {
      ...chosen,
      options: shuffleArray(chosen.options),
    };
  }, [usedIds, currentLevel]);

  const resetDiagnostic = () => {
    setStep(0);
    setCurrentLevel(2);
    setUsedIds([]);
    setAnswers([]);
    setSelectedOption(null);
    setFinishedEstimate(null);
  };

  const handleConfirmAnswer = () => {
    if (!selectedOption || !currentQuestion) return;
    const isCorrect = selectedOption === currentQuestion.correctAnswer;
    const nextAnswers = [
      ...answers,
      { level: currentQuestion.level, isCorrect, grammarTag: currentQuestion.grammarTag },
    ];
    setAnswers(nextAnswers);
    setUsedIds((prev) => [...prev, currentQuestion.id]);
    setSelectedOption(null);

    if (step + 1 >= 6 || usedIds.length + 1 >= DIAGNOSTIC_POOL.length) {
      const est = estimateHSKFromDiagnostic(nextAnswers);
      setFinishedEstimate(est);
    } else {
      setCurrentLevel(computeDiagnosticNextLevel(currentQuestion.level, isCorrect));
      setStep((s) => s + 1);
    }
  };

  const handleApplyEstimate = () => {
    if (finishedEstimate === null) return;
    const weakTags = answers.filter((a) => !a.isCorrect).map((a) => a.grammarTag);
    completeOnboarding(finishedEstimate, weakTags);
    resetDiagnostic();
  };

  return (
    <AnimatePresence>
      {diagnosticOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Calibração Adaptativa de Nível HSK"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="w-full max-w-2xl bg-white dark:bg-[#16161B] rounded-[24px] p-6 sm:p-8 shadow-2xl border border-[#ECECF0] dark:border-white/10 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#5B7CFA] dark:text-[#8BA3FF] mb-1">
                  Nivelamento adaptativo · Atual: HSK {profile.estimatedHSK.toFixed(1)}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
                  Calibre seu ponto de partida
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDiagnosticOpen(false)}
                aria-label="Fechar calibração"
                className="p-2 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switch */}
            <div className="inline-flex p-1 rounded-full bg-[#F4F4F7] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] mb-6">
              <button
                type="button"
                onClick={() => setMode("adaptive")}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "adaptive"
                    ? "bg-white dark:bg-[#2A2A33] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                    : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                }`}
              >
                Teste Relâmpago (6 questões)
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "manual"
                    ? "bg-white dark:bg-[#2A2A33] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                    : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                }`}
              >
                Escolher HSK Manualmente
              </button>
            </div>

            {mode === "manual" ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {ALL_HSK3_LEVELS.map((lvl) => {
                  const info = HSK_DESCRIPTIONS[lvl];
                  const isCurrent = Math.round(profile.estimatedHSK) === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setManualHSKLevel(lvl);
                        resetDiagnostic();
                      }}
                      className={`text-left p-3.5 rounded-[18px] border transition-all cursor-pointer ${
                        isCurrent
                          ? "bg-[#EEF1FF] dark:bg-[#202642] text-[#141418] dark:text-[#F5F5F7] border-[#5B7CFA]"
                          : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className={`font-display font-bold text-xs ${
                            isCurrent ? "text-[#5B7CFA] dark:text-[#8BA3FF]" : "text-[#141418] dark:text-[#F5F5F7]"
                          }`}
                        >
                          {info.title}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mb-1">
                        {info.words}
                      </p>
                      <p className="text-[11px] leading-relaxed text-[#6E6E77] dark:text-[#9898A2] break-words">
                        {info.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : finishedEstimate !== null ? (
              <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#E6FAF3] dark:bg-[#122D26] text-[#15805D] dark:text-[#4CE0B3] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">Resultado do Diagnóstico</p>
                  <p className="font-display text-4xl font-extrabold tracking-[-0.03em] text-[#141418] dark:text-[#F5F5F7] mt-1 tabular-nums">
                    HSK {finishedEstimate.toFixed(1)}
                  </p>
                  <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] mt-2 max-w-md mx-auto">
                    Você acertou {answers.filter((a) => a.isCorrect).length} de {answers.length} questões
                    adaptativas. Seus próximos simulados serão calibrados exatamente para esse nível.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={resetDiagnostic}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/10 text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F4F4F7] dark:hover:bg-[#24242C] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Refazer
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyEstimate}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 cursor-pointer"
                  >
                    Aplicar HSK {finishedEstimate.toFixed(1)}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between text-xs text-[#6E6E77] dark:text-[#9898A2]">
                  <span className="font-semibold text-[#141418] dark:text-[#F5F5F7] tabular-nums">
                    Questão {step + 1} de 6 · Dificuldade atual: HSK {currentQuestion.level}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5 text-[#5B7CFA]" />
                    Ajuste dinâmico por resposta
                  </span>
                </div>

                <div className="w-full h-1.5 bg-[#F2F2F5] dark:bg-[#22222A] rounded-full overflow-hidden">
                  <div
                    className="h-full manda-aura-gradient rounded-full transition-all duration-300"
                    style={{ width: `${((step + 1) / 6) * 100}%` }}
                  />
                </div>

                <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-5 sm:p-6 space-y-3">
                  <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                    {currentQuestion.instructionPt}
                  </p>
                  <SmartHanziText
                    segments={currentQuestion.segments}
                    fallbackText={currentQuestion.promptHanzi}
                    size="lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.options.map((option) => {
                    const active = selectedOption === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSelectedOption(option)}
                        className={`p-4 rounded-[16px] text-left text-sm font-medium border transition-all cursor-pointer ${
                          active
                            ? "bg-[#EEF1FF] dark:bg-[#202642] text-[#5B7CFA] dark:text-[#8BA3FF] border-[#5B7CFA] font-semibold"
                            : "bg-white dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={!selectedOption}
                    onClick={handleConfirmAnswer}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold disabled:opacity-35 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    {step === 5 ? "Finalizar Calibração" : "Confirmar e Avançar"}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
