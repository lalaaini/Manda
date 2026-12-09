import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  RotateCcw,
  Volume2,
  XCircle,
} from "lucide-react";
import { ExamResult, GeneratedExam, WordSegment } from "../../types";
import { useLearning } from "../../context/LearningContext";
import { SmartHanziText } from "../../components/ui/SmartHanziText";
import { speakChinese } from "../../services/speechService";

interface ExamResultsViewProps {
  exam: GeneratedExam;
  result: ExamResult;
  onNewExam: () => void;
  onGoToStats: () => void;
}

export function ExamResultsView({
  exam,
  result,
  onNewExam,
  onGoToStats,
}: ExamResultsViewProps) {
  const { addWordToReview, speechRate } = useLearning();
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});

  const handleSaveWord = (seg: WordSegment) => {
    addWordToReview(seg, exam.hskLevel);
    setSavedWords((prev) => ({ ...prev, [seg.hanzi]: true }));
  };

  const sectionCards = [
    { label: "Audição (听力)", score: result.sectionScores.listening },
    { label: "Leitura (阅读)", score: result.sectionScores.reading },
    { label: "Escrita (书写)", score: result.sectionScores.writing },
  ].filter((s) => s.score !== null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-8"
    >
      {/* Hero Result Summary Card */}
      <div className="bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
            <span
              className={`px-3.5 py-1 rounded-full border ${
                result.passed
                  ? "bg-[#4CE0B3]/15 text-[#0F766E] dark:text-[#4CE0B3] border-[#4CE0B3]/35"
                  : "bg-[#FEF2F2] dark:bg-[#2A1417] text-[#DC2626] dark:text-[#F87171] border-[#FECACA] dark:border-[#7F1D1D]/60"
              }`}
            >
              {result.passed ? "Aprovado · Corte oficial ≥ 60%" : "Em Evolução · Meta 60%"}
            </span>
            <span className="text-[#6E6E77] dark:text-[#9898A2]">
              HSK 3.0 · Nível {exam.hskLevel} · {exam.questions.length} questões
            </span>
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            {result.passed
              ? "Mandou bem no simulado!"
              : "Bom treino! Veja onde ajustar."}
          </h2>

          <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed max-w-xl">
            Seu perfil já foi atualizado com este resultado. Salve qualquer palavra nova abaixo com
            1 clique para revisar depois.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onNewExam}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Gerar Novo Simulado
            </button>
            <button
              type="button"
              onClick={onGoToStats}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] text-sm font-semibold hover:border-[#5B7CFA] transition-colors cursor-pointer"
            >
              Ver Meu Progresso
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
              Pontuação Geral
            </span>
            <span className="font-display text-5xl font-extrabold tabular-nums text-[#5B7CFA]">
              {result.overallScore}
              <span className="text-lg text-[#6E6E77] dark:text-[#9898A2] font-semibold">/100</span>
            </span>
          </div>

          <div className="space-y-3">
            {sectionCards.map((sec) => (
              <div key={sec.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#141418] dark:text-[#E5E5EA] font-medium">
                    {sec.label}
                  </span>
                  <span className="font-bold tabular-nums text-[#141418] dark:text-[#F5F5F7]">
                    {sec.score}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#ECECF0] dark:bg-[#2A2A34] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      (sec.score ?? 0) >= 60 ? "manda-aura-gradient" : "bg-[#EF4444]"
                    }`}
                    style={{ width: `${sec.score ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {result.detectedWeakPoints.length > 0 && (
            <div className="pt-3 border-t border-[#ECECF0] dark:border-white/[0.08]">
              <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mb-1.5">
                Pontos registrados para o próximo treino:
              </p>
              <p className="text-xs text-[#5B7CFA] font-semibold">
                {result.detectedWeakPoints.join(" · ")}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Question-by-Question Detailed Review */}
      <div className="space-y-4">
        <h3 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
          Revisão Detalhada Questão por Questão
        </h3>

        <div className="space-y-4">
          {exam.questions.map((q, index) => {
            const qr = result.questionResults.find((r) => r.questionId === q.id);
            const isCorrect = qr?.isCorrect ?? false;

            return (
              <div
                key={q.id}
                className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-[#10B981] dark:text-[#4CE0B3]">
                        <CheckCircle2 className="w-4 h-4" />
                        Correta ({qr?.score ?? 100}%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#DC2626] dark:text-[#F87171]">
                        <XCircle className="w-4 h-4" />
                        Revisar ({qr?.score ?? 0}%)
                      </span>
                    )}
                    <span className="text-[#6E6E77] dark:text-[#9898A2]" aria-hidden="true">·</span>
                    <span className="text-[#6E6E77] dark:text-[#9898A2]">
                      Questão {index + 1} · {q.grammarTag}
                    </span>
                  </div>

                  {q.audioScript && (
                    <button
                      type="button"
                      onClick={() => speakChinese(q.audioScript!, { rate: speechRate })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#5B7CFA] hover:bg-[#5B7CFA] hover:text-white transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Reouvir áudio
                    </button>
                  )}
                </div>

                {/* Audio Transcript if Listening */}
                {q.audioScript && (
                  <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[18px] p-4 border border-[#ECECF0] dark:border-white/[0.08] space-y-1">
                    <p className="text-[11px] font-semibold text-[#5B7CFA]">
                      Transcrição do Áudio
                    </p>
                    <p className="font-hanzi text-base font-medium text-[#141418] dark:text-[#F5F5F7]">
                      {q.audioScript}
                    </p>
                    {q.audioPinyin && (
                      <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                        {q.audioPinyin}
                      </p>
                    )}
                    {q.audioTranslation && (
                      <p className="text-xs text-[#141418]/80 dark:text-[#E5E5EA] pt-1">
                        Tradução: {q.audioTranslation}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mb-1.5">
                    {q.instructionPt}
                  </p>
                  <SmartHanziText
                    segments={q.segments}
                    fallbackText={q.promptHanzi}
                    size="md"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[18px] p-3.5 border border-[#ECECF0] dark:border-white/[0.08]">
                    <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mb-1">
                      Sua resposta
                    </p>
                    <p
                      className={`font-hanzi font-semibold ${
                        isCorrect
                          ? "text-[#10B981] dark:text-[#4CE0B3]"
                          : "text-[#DC2626] dark:text-[#F87171]"
                      }`}
                    >
                      {qr?.userAnswer || "Sem resposta"}
                    </p>
                  </div>
                  <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[18px] p-3.5 border border-[#ECECF0] dark:border-white/[0.08]">
                    <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mb-1">
                      {q.questionType === "guided_writing"
                        ? "Versão recomendada"
                        : "Resposta oficial"}
                    </p>
                    <p className="font-hanzi font-semibold text-[#141418] dark:text-[#F5F5F7]">
                      {qr?.writingEval?.correctedHanzi || q.correctAnswer}
                    </p>
                    {qr?.writingEval?.correctedPinyin && (
                      <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                        {qr.writingEval.correctedPinyin}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[18px] p-4 border border-[#ECECF0] dark:border-white/[0.08]">
                  <p className="text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] mb-1">
                    Explicação Didática
                  </p>
                  <p className="text-sm text-[#6E6E77] dark:text-[#C8C8D0] leading-relaxed">
                    {qr?.writingEval?.feedbackPt || q.explanation}
                  </p>
                </div>

                {/* 1-click Save Key Vocabulary */}
                {q.keyVocabulary && q.keyVocabulary.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs font-medium text-[#6E6E77] dark:text-[#9898A2]">
                      Salvar na fila de revisão:
                    </span>
                    {q.keyVocabulary.map((vocab) => {
                      const isSaved = savedWords[vocab.hanzi];
                      return (
                        <button
                          key={vocab.hanzi}
                          type="button"
                          onClick={() => handleSaveWord(vocab)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                            isSaved
                              ? "bg-[#4CE0B3] text-[#141418]"
                              : "bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:bg-[#141418] hover:text-white dark:hover:bg-[#F5F5F7] dark:hover:text-[#141418]"
                          }`}
                        >
                          {isSaved ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <BookmarkPlus className="w-3.5 h-3.5" />
                          )}
                          <span className="font-hanzi">{vocab.hanzi}</span>
                          <span className="opacity-75">({vocab.meaning})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
